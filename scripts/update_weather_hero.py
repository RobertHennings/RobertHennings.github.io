#!/usr/bin/env python3
"""Build the ECMWF hero animation dataset for the homepage.

Fetches the latest available ECMWF IFS 0.25 degree open-data forecast run,
extracts mean sea-level pressure and 10 m wind for a Europe-focused domain,
downsamples it to a 0.5 degree grid and encodes it (together with Natural
Earth coastlines) into assets/weather/hero-wind-data.js.

Data: ECMWF IFS open data (CC BY 4.0) - https://data.ecmwf.int/
Coastlines: Natural Earth 1:50m (public domain) - https://www.naturalearthdata.com/
"""

from __future__ import annotations

import argparse
import base64
import io
import json
import struct
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Callable

import eccodes
import numpy as np
import requests
from PIL import Image

# Europe-focused domain: lon_min, lon_max, lat_min, lat_max
DOMAIN = (-40.0, 65.0, 34.0, 70.0)
GRID_STEP = 0.5  # degrees (source data is 0.25 degrees)
FORECAST_STEPS = (0, 6, 12, 18, 24, 30, 36, 42, 48)  # hours
WIND_RANGE = (-45.0, 45.0)  # m/s
MSL_RANGE = (900.0, 1070.0)  # hPa

BASE_URL = "https://data.ecmwf.int/forecasts"
COASTLINE_URL = (
    "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/"
    "master/geojson/ne_50m_coastline.geojson"
)
PARAMS = ("msl", "10u", "10v")
USER_AGENT = (
    "RobertHennings.github.io-weather-hero/1.0 "
    "(+https://github.com/RobertHennings/RobertHennings.github.io)"
)
COAST_MARGIN = 1.0  # degrees around the domain kept for coastlines


def log(message: str) -> None:
    print(message, file=sys.stderr, flush=True)


def request_with_retries(url: str, headers: dict | None = None, timeout: int = 30) -> requests.Response:
    last_error: Exception | None = None
    for attempt in range(4):
        try:
            response = requests.get(url, headers=headers, timeout=timeout)
            if response.status_code in (404, 403):
                return response
            response.raise_for_status()
            return response
        except Exception as exc:  # noqa: BLE001 - retry network errors
            last_error = exc
            time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"Failed to fetch {url}: {last_error}")


def run_urls(run: datetime) -> tuple[str, Callable[[int, str], str]]:
    run_dir = f"{BASE_URL}/{run:%Y%m%d}/{run:%H}z/ifs/0p25/oper"
    prefix = f"{run:%Y%m%d%H%M%S}"

    def url(step: int, extension: str) -> str:
        return f"{run_dir}/{prefix}-{step}h-oper-fc.{extension}"

    return run_dir, url


def candidate_runs(now: datetime) -> list[datetime]:
    runs = []
    for days_ago in range(0, 6):
        day = now - timedelta(days=days_ago)
        for hour in (12, 0):
            run = datetime(day.year, day.month, day.day, hour, tzinfo=timezone.utc)
            if run <= now:
                runs.append(run)
    runs.sort(reverse=True)
    return runs


def read_index(url: str, step: int) -> dict[str, dict] | None:
    response = request_with_retries(url)
    if response.status_code != 200:
        return None
    selected: dict[str, dict] = {}
    for line in response.text.splitlines():
        line = line.strip()
        if not line:
            continue
        entry = json.loads(line)
        if (
            entry.get("param") in PARAMS
            and entry.get("levtype") == "sfc"
            and str(entry.get("step")) == str(step)
        ):
            selected[entry["param"]] = entry
    return selected if all(param in selected for param in PARAMS) else None


def download_range(url: str, offset: int, length: int) -> bytes:
    response = request_with_retries(
        url, headers={"Range": f"bytes={offset}-{offset + length - 1}"}
    )
    if response.status_code not in (200, 206):
        raise RuntimeError(f"Range request failed ({response.status_code}) for {url}")
    data = response.content
    if len(data) != length:
        raise RuntimeError(f"Expected {length} bytes from {url}, got {len(data)}")
    return data


def load_run(now: datetime, forced_run: datetime | None) -> tuple[datetime, dict[int, dict[str, np.ndarray]]]:
    runs = [forced_run] if forced_run is not None else candidate_runs(now)

    for run in runs:
        _, url = run_urls(run)
        log(f"Checking ECMWF IFS run {run:%Y-%m-%d %H:%M} UTC ...")
        try:
            indexes = {}
            ok = True
            for step in FORECAST_STEPS:
                index = read_index(url(step, "index"), step)
                if index is None:
                    ok = False
                    break
                indexes[step] = index
            if not ok:
                continue

            jobs = []
            for step in FORECAST_STEPS:
                grib_url = url(step, "grib2")
                for param in PARAMS:
                    entry = indexes[step][param]
                    jobs.append((step, param, grib_url, int(entry["_offset"]), int(entry["_length"])))

            log(f"Downloading {len(jobs)} GRIB2 fields ...")
            with ThreadPoolExecutor(max_workers=8) as pool:
                payloads = list(
                    pool.map(lambda job: download_range(job[2], job[3], job[4]), jobs)
                )

            fields: dict[int, dict[str, np.ndarray]] = {step: {} for step in FORECAST_STEPS}
            for (step, param, *_), payload in zip(jobs, payloads):
                fields[step][param] = decode_grib(payload, param)
            return run, fields
        except Exception as exc:  # noqa: BLE001 - fall through to older run
            log(f"  run unavailable ({exc}); trying an older run")
            continue

    raise RuntimeError("No usable ECMWF open-data run found")


def decode_grib(payload: bytes, expected_param: str) -> np.ndarray:
    gid = eccodes.codes_new_from_message(payload)
    try:
        short_name = eccodes.codes_get(gid, "shortName")
        if short_name != expected_param:
            raise RuntimeError(f"Expected {expected_param}, got {short_name}")
        values = np.asarray(eccodes.codes_get_values(gid), dtype=np.float64)
        ni = int(eccodes.codes_get(gid, "Ni"))
        nj = int(eccodes.codes_get(gid, "Nj"))
        return values.reshape(nj, ni)
    finally:
        eccodes.codes_release(gid)


def grid_shape() -> tuple[int, int, int, int]:
    lon_min, lon_max, lat_min, lat_max = DOMAIN
    nx = int(round((lon_max - lon_min) / GRID_STEP)) + 1
    ny = int(round((lat_max - lat_min) / GRID_STEP)) + 1
    return nx, ny, nx * 2, ny * len(FORECAST_STEPS)


def extract_grid(grib: np.ndarray, param: str) -> np.ndarray:
    """Sample the global 0.25 degree field onto our 0.5 degree Europe grid.

    Rows are returned south-to-north (lat_min -> lat_max), columns west-to-east.
    """
    lon_min, _, lat_min, _ = DOMAIN
    nx, ny, _, _ = grid_shape()
    src_lon_first = -180.0
    src_lat_first = 90.0
    src_step = 0.25
    src_ni, src_nj = 1440, 721

    lons = lon_min + np.arange(nx) * GRID_STEP
    lats = lat_min + np.arange(ny) * GRID_STEP
    i_idx = np.round(((lons - src_lon_first) % 360.0) / src_step).astype(int) % src_ni
    j_idx = np.round((src_lat_first - lats) / src_step).astype(int)
    if j_idx.min() < 0 or j_idx.max() >= src_nj:
        raise RuntimeError("Requested domain is outside the source grid")
    grid = grib[np.ix_(j_idx, i_idx)]
    if param == "msl":
        grid = grid / 100.0  # Pa -> hPa
    return grid


def encode_png(fields: dict[int, dict[str, np.ndarray]]) -> bytes:
    nx, ny, width, height = grid_shape()
    pixels = np.zeros((height, width, 3), dtype=np.uint8)

    w_lo, w_hi = WIND_RANGE
    p_lo, p_hi = MSL_RANGE

    for index, step in enumerate(FORECAST_STEPS):
        u = extract_grid(fields[step]["10u"], "10u")
        v = extract_grid(fields[step]["10v"], "10v")
        msl = extract_grid(fields[step]["msl"], "msl")

        u8 = np.clip(np.rint((u - w_lo) / (w_hi - w_lo) * 255.0), 0, 255).astype(np.uint8)
        v8 = np.clip(np.rint((v - w_lo) / (w_hi - w_lo) * 255.0), 0, 255).astype(np.uint8)
        m16 = np.clip(np.rint((msl - p_lo) / (p_hi - p_lo) * 65535.0), 0, 65535).astype(np.uint16)

        rows = slice(index * ny, (index + 1) * ny)
        pixels[rows, 0:nx, 0] = u8
        pixels[rows, 0:nx, 1] = v8
        pixels[rows, nx : 2 * nx, 0] = (m16 >> 8).astype(np.uint8)
        pixels[rows, nx : 2 * nx, 1] = (m16 & 0xFF).astype(np.uint8)

    image = Image.fromarray(pixels)
    buffer = io.BytesIO()
    image.save(buffer, format="PNG", optimize=True, compress_level=9)
    return buffer.getvalue()


def encode_coastlines(geojson: dict) -> str:
    lon_min, lon_max, lat_min, lat_max = DOMAIN
    lon_min -= COAST_MARGIN
    lon_max += COAST_MARGIN
    lat_min -= COAST_MARGIN
    lat_max += COAST_MARGIN

    chunks: list[bytes] = []
    separator = struct.pack("<hh", 32767, 32767)

    def emit(line: list[tuple[float, float]]) -> None:
        cleaned: list[tuple[float, float]] = []
        for lon, lat in line:
            point = (int(round(lon * 100)), int(round(lat * 100)))
            if not cleaned or point != cleaned[-1]:
                cleaned.append(point)
        if len(cleaned) < 2:
            return
        chunks.append(b"".join(struct.pack("<hh", x, y) for x, y in cleaned))
        chunks.append(separator)

    def handle_linestring(coords: list) -> None:
        current: list[tuple[float, float]] = []
        for coord in coords:
            lon, lat = float(coord[0]), float(coord[1])
            if lon_min <= lon <= lon_max and lat_min <= lat <= lat_max:
                current.append((lon, lat))
            else:
                emit(current)
                current = []
        emit(current)

    for feature in geojson.get("features", []):
        geometry = feature.get("geometry") or {}
        geom_type = geometry.get("type")
        coords = geometry.get("coordinates") or []
        if geom_type == "LineString":
            handle_linestring(coords)
        elif geom_type == "MultiLineString":
            for line in coords:
                handle_linestring(line)

    return base64.b64encode(b"".join(chunks)).decode("ascii")


def load_coastlines(url: str) -> str:
    log("Fetching Natural Earth coastlines ...")
    response = request_with_retries(url, timeout=60)
    response.raise_for_status()
    return encode_coastlines(response.json())


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output",
        default="assets/weather/hero-wind-data.js",
        help="Output JavaScript file (default: %(default)s)",
    )
    parser.add_argument(
        "--run",
        help="Force a specific run as YYYYMMDDHH (UTC), e.g. 2026122400",
    )
    parser.add_argument(
        "--coastline-url",
        default=COASTLINE_URL,
        help="GeoJSON coastline source (default: Natural Earth 50m)",
    )
    args = parser.parse_args()

    forced_run = None
    if args.run:
        forced_run = datetime.strptime(args.run, "%Y%m%d%H").replace(tzinfo=timezone.utc)

    now = datetime.now(timezone.utc)
    run, fields = load_run(now, forced_run)
    log("Encoding wind/pressure fields ...")
    png_bytes = encode_png(fields)
    coast_b64 = load_coastlines(args.coastline_url)

    nx, ny, _, _ = grid_shape()
    payload = {
        "run": f"{run:%Y-%m-%dT%H:%M:%SZ}",
        "name": "Europe",
        "steps": list(FORECAST_STEPS),
        "lon0": DOMAIN[0],
        "lat0": DOMAIN[2],
        "step": GRID_STEP,
        "nx": nx,
        "ny": ny,
        "box": [DOMAIN[0], DOMAIN[1], DOMAIN[2], DOMAIN[3]],
        "wind": list(WIND_RANGE),
        "msl": list(MSL_RANGE),
        "img": "data:image/png;base64," + base64.b64encode(png_bytes).decode("ascii"),
        "coast": coast_b64,
    }

    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    header = (
        "/* Generated by scripts/update_weather_hero.py. "
        "ECMWF IFS open data (CC BY 4.0) + Natural Earth coastlines. */\n"
    )
    output.write_text(header + "window.TOPO_WX=" + json.dumps(payload, separators=(",", ":")) + ";\n")
    log(f"Wrote {output} ({output.stat().st_size / 1024:.0f} KB) "
        f"from run {run:%Y-%m-%d %H:%M} UTC, PNG {len(png_bytes) / 1024:.0f} KB")


if __name__ == "__main__":
    main()

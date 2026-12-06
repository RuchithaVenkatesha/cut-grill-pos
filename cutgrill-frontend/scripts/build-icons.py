"""Rasterize our simple SVG monogram to browser icon formats. Requires Pillow."""
from pathlib import Path
import re
import xml.etree.ElementTree as ET

from PIL import Image, ImageDraw

PUBLIC = Path(__file__).resolve().parents[1] / "public"
TOKEN = r"[MLHVCZ]|[-+]?(?:\d*\.)?\d+(?:[eE][-+]?\d+)?"


def flatten(path):
    """Flatten the SVG's absolute line/cubic paths; reject unsupported commands."""
    if re.sub(TOKEN, "", path).replace(",", "").strip():
        raise ValueError("This renderer supports only absolute M/L/H/V/C/Z paths")
    tokens = re.findall(TOKEN, path)
    points, current, start = [], (0, 0), (0, 0)
    index, command = 0, ""
    while index < len(tokens):
        if tokens[index] in "MLHVCZ":
            command = tokens[index]
            index += 1
        if command == "Z":
            points.append(start)
            current = start
            command = ""
            continue
        count = {"M": 2, "L": 2, "H": 1, "V": 1, "C": 6}[command]
        values = list(map(float, tokens[index:index + count]))
        index += count
        if command == "C":
            p0 = current
            p1, p2, p3 = values[:2], values[2:4], values[4:]
            for step in range(1, 65):
                t = step / 64
                points.append(tuple((1-t)**3*p0[axis] + 3*(1-t)**2*t*p1[axis]
                                    + 3*(1-t)*t*t*p2[axis] + t**3*p3[axis] for axis in (0, 1)))
            current = tuple(p3)
        else:
            current = ((values[0], current[1]) if command == "H" else
                       (current[0], values[0]) if command == "V" else tuple(values))
            points.append(current)
            if command == "M":
                start = current
                command = "L"
    return points


def render():
    root = ET.parse(PUBLIC / "favicon.svg").getroot()
    ns = {"svg": "http://www.w3.org/2000/svg"}
    assert root.attrib["viewBox"] == "0 0 64 64"
    group = root.find("svg:g", ns)
    match = re.fullmatch(r"translate\(([-.\d]+) ([-.\d]+)\) scale\(([-.\d]+)\)", group.attrib["transform"])
    offset_x, offset_y, scale = map(float, match.groups())
    supersample = 32
    image = Image.new("RGBA", (64 * supersample, 64 * supersample), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    rect = root.find("svg:rect", ns)
    draw.rounded_rectangle((0, 0, image.width-1, image.height-1), radius=float(rect.attrib["rx"])*supersample, fill=rect.attrib["fill"])
    for path in group.findall("svg:path", ns):
        points = [((x*scale + offset_x)*supersample, (y*scale + offset_y)*supersample)
                  for x, y in flatten(path.attrib["d"])]
        draw.polygon(points, fill=path.attrib["fill"])
    for size, filename in [(32, "favicon-32x32.png"), (180, "apple-touch-icon.png")]:
        image.resize((size, size), Image.Resampling.LANCZOS).save(PUBLIC / filename)
    image.resize((256, 256), Image.Resampling.LANCZOS).save(PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    print("Built SVG-derived PNG, ICO (16/32/48), and Apple touch icons.")


if __name__ == "__main__":
    render()

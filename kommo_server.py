"""Loopback Kommo preview with a server-side image integration."""

import argparse
import base64
import binascii
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from uuid import uuid4


MODELS = {
    "gpt-image-2.6-flare": "GPT Image Flare",
    "gpt-image-2.6-sunburst": "GPT Image Sunburst",
}
MAX_BODY = 28 * 1024 * 1024
FORMATS = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp"}


def decode_image(value):
    if not isinstance(value, str):
        raise ValueError("Reference images must be local image data.")
    prefix, _, encoded = value.partition(",")
    mime = prefix.removeprefix("data:").removesuffix(";base64")
    if mime not in FORMATS or prefix != f"data:{mime};base64":
        raise ValueError("Use PNG, JPEG, or WebP reference images.")
    try:
        contents = base64.b64decode(encoded, validate=True)
    except binascii.Error as exc:
        raise ValueError("A reference image could not be read.") from exc
    if not contents:
        raise ValueError("A reference image is empty.")
    return mime, contents


def image_api(api_key, model, prompt, count, images):
    fields = {
        "model": model, "prompt": prompt, "n": count, "size": "auto",
        "quality": "medium", "output_format": "jpeg", "output_compression": 86,
    }
    endpoint = "generations"
    content = json.dumps(fields).encode()
    content_type = "application/json"
    if images:
        endpoint = "edits"
        boundary = uuid4().hex
        parts = [
            f'--{boundary}\r\nContent-Disposition: form-data; name="{key}"\r\n\r\n{value}\r\n'.encode()
            for key, value in fields.items()
        ]
        for index, (mime, data) in enumerate(images):
            parts.extend([
                (f'--{boundary}\r\nContent-Disposition: form-data; name="image[]"; '
                 f'filename="reference-{index}.{FORMATS[mime]}"\r\nContent-Type: {mime}\r\n\r\n').encode(),
                data, b"\r\n",
            ])
        parts.append(f"--{boundary}--\r\n".encode())
        content, content_type = b"".join(parts), f"multipart/form-data; boundary={boundary}"
    request = Request(
        f"https://api.openai.com/v1/images/{endpoint}", data=content,
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": content_type},
        method="POST",
    )
    with urlopen(request, timeout=300) as response:
        result = json.load(response)
    return [item["b64_json"] for item in result.get("data", []) if item.get("b64_json")]


class KommoHandler(SimpleHTTPRequestHandler):
    def json_reply(self, status, data):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def local_host(self):
        port = self.server.server_address[1]
        return self.headers.get("Host") in {f"127.0.0.1:{port}", f"localhost:{port}"}

    def do_GET(self):
        if self.path == "/api/image-models":
            if not self.local_host():
                return self.json_reply(403, {"error": "Use the local Kommo address."})
            return self.json_reply(200, {
                "models": MODELS, "configured": bool(os.environ.get("OPENAI_API_KEY")),
            })
        return super().do_GET()

    def do_POST(self):
        if self.path != "/api/images":
            return self.json_reply(404, {"error": "Unknown route."})
        if not self.local_host() or self.headers.get("Origin") != f"http://{self.headers.get('Host')}":
            return self.json_reply(403, {"error": "Open Kommo from its local server."})
        if self.headers.get_content_type() != "application/json":
            return self.json_reply(415, {"error": "Expected a JSON request."})
        key = os.environ.get("OPENAI_API_KEY")
        if not key:
            return self.json_reply(503, {"error": "Set OPENAI_API_KEY and restart the local Kommo server."})
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= MAX_BODY:
                return self.json_reply(413, {"error": "Use smaller reference images and try again."})
            params = json.loads(self.rfile.read(size))
            if not isinstance(params, dict):
                raise ValueError("Expected an image generation object.")
            model, prompt = params.get("model"), params.get("prompt")
            count, references = params.get("count"), params.get("images", [])
            if model not in MODELS or not isinstance(prompt, str) or not 0 < len(prompt.strip()) <= 12000:
                raise ValueError("Choose a supported model and enter a prompt up to 12,000 characters.")
            if type(count) is not int or not 1 <= count <= 5 or not isinstance(references, list) or len(references) > 4:
                raise ValueError("Use one to five outputs and at most four reference images.")
            images = [decode_image(reference) for reference in references]
            outputs = image_api(key, model, prompt, count, images)
        except (ValueError, TypeError) as exc:
            return self.json_reply(400, {"error": str(exc)})
        except HTTPError as exc:
            return self.json_reply(502, {"error": f"The image provider returned HTTP {exc.code}. Check your model access, API billing, and inputs."})
        except (URLError, TimeoutError):
            return self.json_reply(502, {"error": "The image provider did not respond. Try again when the connection is available."})
        if not outputs:
            return self.json_reply(502, {"error": "The image provider returned no images."})
        return self.json_reply(200, {"images": outputs})


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    directory = Path(__file__).resolve().parent / "agent-workbench-concepts"
    with ThreadingHTTPServer(("127.0.0.1", args.port), partial(KommoHandler, directory=str(directory))) as server:
        print(f"Kommo at http://127.0.0.1:{args.port}", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()

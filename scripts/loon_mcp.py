#!/usr/bin/env python3
"""Zero-dependency CLI client for an iOS Loon MCP Streamable HTTP endpoint.

Configuration via environment variables (never commit secrets or private URLs):
  LOON_MCP_URL         Required HTTPS MCP endpoint URL (e.g. https://example.com/mcp)
  LOON_MCP_TOKEN       Required Bearer token (also accepts LOON_MCP_AUTOMATION_TOKEN
                       or LOON_MCP_KEY as fallbacks)
  LOON_MCP_TIMEOUT     Optional request timeout in seconds (default: 20)
  LOON_MCP_ALLOW_HTTP  Set to "1" only for explicit local loopback HTTP testing
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import Any


def _load_config() -> tuple[str, str, int]:
    url = os.environ.get("LOON_MCP_URL", "").strip()
    if not url:
        raise SystemExit("Error: LOON_MCP_URL is not set. Configure it in project secrets/environment variables.")
    parsed = urllib.parse.urlsplit(url)
    allow_http = os.environ.get("LOON_MCP_ALLOW_HTTP", "") == "1"
    if parsed.scheme != "https" and not (allow_http and parsed.scheme == "http"):
        raise SystemExit("Error: LOON_MCP_URL must use https:// (set LOON_MCP_ALLOW_HTTP=1 only for loopback tests).")
    token = (
        os.environ.get("LOON_MCP_TOKEN")
        or os.environ.get("LOON_MCP_AUTOMATION_TOKEN")
        or os.environ.get("LOON_MCP_KEY")
        or ""
    ).strip()
    if not token:
        raise SystemExit(
            "Error: LOON_MCP_TOKEN is not set. Configure it in project secrets/environment variables."
        )
    try:
        timeout = int(os.environ.get("LOON_MCP_TIMEOUT", "20"))
    except ValueError:
        timeout = 20
    return url, token, max(1, timeout)


class MCPClient:
    def __init__(self, url: str, token: str, timeout: int) -> None:
        self.url = url
        self._token = token
        self.timeout = timeout
        self.session_id: str | None = None
        self._next_id = 1

    def _post(self, payload: dict[str, Any]) -> dict[str, Any] | None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        headers = {
            "Authorization": f"Bearer {self._token}",
            "Content-Type": "application/json",
            "Accept": "application/json, text/event-stream",
            "User-Agent": "qx-rules-loon-mcp/1.0",
        }
        if self.session_id:
            headers["Mcp-Session-Id"] = self.session_id
        req = urllib.request.Request(self.url, data=body, headers=headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                sid = resp.headers.get("Mcp-Session-Id")
                if sid:
                    self.session_id = sid
                ctype = (resp.headers.get("Content-Type") or "").lower()
                raw = resp.read().decode("utf-8", errors="replace")
        except urllib.error.HTTPError as exc:
            raw_err = exc.read().decode("utf-8", errors="replace")[:500]
            raise RuntimeError(f"MCP HTTP {exc.code}: {raw_err}") from None
        except urllib.error.URLError as exc:
            raise RuntimeError(f"MCP connection failed: {exc.reason}") from None

        if not raw.strip():
            return None
        if "text/event-stream" in ctype:
            last_obj: dict[str, Any] | None = None
            data_lines: list[str] = []
            for line in raw.splitlines() + [""]:
                if not line.strip():
                    if data_lines:
                        try:
                            obj = json.loads("\n".join(data_lines))
                            if isinstance(obj, dict):
                                last_obj = obj
                                if "result" in obj or "error" in obj:
                                    return obj
                        except json.JSONDecodeError:
                            pass
                        data_lines = []
                elif line.startswith("data:"):
                    data_lines.append(line[5:].lstrip(" "))
            return last_obj
        obj = json.loads(raw)
        if not isinstance(obj, dict):
            raise RuntimeError("Unexpected non-object JSON-RPC response")
        return obj

    def rpc(self, method: str, params: dict[str, Any] | None = None) -> Any:
        msg_id = self._next_id
        self._next_id += 1
        payload: dict[str, Any] = {"jsonrpc": "2.0", "id": msg_id, "method": method}
        if params is not None:
            payload["params"] = params
        resp = self._post(payload)
        if resp is None:
            raise RuntimeError(f"Empty response for method {method}")
        if "error" in resp:
            raise RuntimeError(f"JSON-RPC error: {json.dumps(resp['error'], ensure_ascii=False)}")
        return resp.get("result")

    def initialize(self) -> None:
        self.rpc(
            "initialize",
            {
                "protocolVersion": "2025-11-25",
                "capabilities": {},
                "clientInfo": {"name": "qx-rules-loon-mcp", "version": "1.0"},
            },
        )
        try:
            self._post({"jsonrpc": "2.0", "method": "notifications/initialized"})
        except RuntimeError:
            # Stateless servers may ignore or reject initialized notifications.
            pass

    def list_tools(self) -> list[dict[str, Any]]:
        tools: list[dict[str, Any]] = []
        cursor: str | None = None
        for _ in range(20):
            params: dict[str, Any] = {"cursor": cursor} if cursor else {}
            res = self.rpc("tools/list", params)
            if not isinstance(res, dict):
                break
            batch = res.get("tools") or []
            tools.extend(t for t in batch if isinstance(t, dict))
            cursor = res.get("nextCursor")
            if not cursor:
                break
        return tools

    def call_tool(self, name: str, arguments: dict[str, Any]) -> tuple[bool, Any]:
        res = self.rpc("tools/call", {"name": name, "arguments": arguments})
        is_error = bool(isinstance(res, dict) and res.get("isError"))
        return is_error, res


def _print_json(data: Any) -> None:
    print(json.dumps(data, indent=2, ensure_ascii=False))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Call an iOS Loon MCP server from QX_rules automation.")
    sub = parser.add_subparsers(dest="cmd", required=True)

    sub.add_parser("status", help="Run read-only Loon health check (status, capture, mitm).")

    p_list = sub.add_parser("list", help="List available MCP tools.")
    p_list.add_argument("--filter", dest="substr", default="", help="Only show tools matching substring.")
    p_list.add_argument("--json", action="store_true", help="Output full JSON list.")

    p_schema = sub.add_parser("schema", help="Print the inputSchema for a specific tool.")
    p_schema.add_argument("name", help="Exact MCP tool name.")

    p_call = sub.add_parser("call", help="Invoke an MCP tool with optional JSON arguments.")
    p_call.add_argument("name", help="Exact MCP tool name.")
    p_call.add_argument("args", nargs="?", default="{}", help="JSON object string of arguments (default: '{}').")

    parsed = parser.parse_args(argv)
    url, token, timeout = _load_config()
    client = MCPClient(url, token, timeout)

    try:
        client.initialize()
        if parsed.cmd == "status":
            out: dict[str, Any] = {}
            had_error = False
            for tool in ("loon_status", "loon_capture_status", "loon_mitm_status"):
                try:
                    is_err, res = client.call_tool(tool, {})
                    out[tool] = res
                    if is_err:
                        had_error = True
                except RuntimeError as exc:
                    out[tool] = {"error": str(exc)}
                    had_error = True
            _print_json(out)
            return 1 if had_error else 0

        if parsed.cmd == "list":
            tools = client.list_tools()
            if parsed.substr:
                q = parsed.substr.lower()
                tools = [
                    t
                    for t in tools
                    if q in str(t.get("name", "")).lower() or q in str(t.get("description", "")).lower()
                ]
            if parsed.json:
                _print_json(tools)
            else:
                for t in tools:
                    desc = str(t.get("description", "")).splitlines()[0][:90] if t.get("description") else ""
                    print(f"{t.get('name', '')}\t{desc}")
                print(f"\nTotal: {len(tools)} tool(s)", file=sys.stderr)
            return 0

        if parsed.cmd == "schema":
            for t in client.list_tools():
                if t.get("name") == parsed.name:
                    _print_json(t)
                    return 0
            print(f"Tool not found: {parsed.name}", file=sys.stderr)
            return 2

        if parsed.cmd == "call":
            try:
                arguments = json.loads(parsed.args)
            except json.JSONDecodeError as exc:
                print(f"Invalid JSON arguments: {exc}", file=sys.stderr)
                return 2
            if not isinstance(arguments, dict):
                print("Arguments must be a JSON object.", file=sys.stderr)
                return 2
            is_err, res = client.call_tool(parsed.name, arguments)
            _print_json(res)
            return 1 if is_err else 0
    except RuntimeError as exc:
        print(str(exc), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

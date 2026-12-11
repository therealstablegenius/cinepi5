"""Linux dedicated-adapter iBeacon agent using the BlueZ hcitool CLI."""
import json
import os
import struct
import subprocess
import time
import urllib.request
import uuid

URL = os.environ["BB_HEADEND"].rstrip("/")
KEY = os.environ["BB_NODE_KEY"]
NAME = os.environ["BB_NODE_NAME"]
ADAPTER = os.getenv("BB_HCI","hci0")
if not URL.startswith(("https://", "http://localhost:", "http://127.0.0.1:")):
    raise SystemExit("Use an HTTPS headend URL.")

def hci(command, params):
    args = ["hcitool","-i",ADAPTER,"cmd","0x08",hex(command),*[f"{value:02x}" for value in params]]
    result = subprocess.run(args, check=True, capture_output=True, text=True, timeout=5)
    lines = result.stdout.splitlines()
    if not lines or lines[-1].split()[-1:] != ["00"]:
        raise RuntimeError("Adapter rejected Bluetooth advertising command")

def apply(config):
    hci(0x000A, bytes([0]))
    if not config["enabled"]:
        return "Advertising disabled"
    packet = bytes.fromhex("02 01 06 1a ff 4c 00 02 15") + uuid.UUID(config["uuid"]).bytes
    packet += struct.pack(">HHb",config["major"],config["minor"],config["power"])
    # 160 × 0.625 ms interval, non-connectable legacy advertisements on all three channels.
    hci(0x0006, struct.pack("<HHBBB6sBB",160,160,3,0,0,bytes(6),7,0))
    hci(0x0008, bytes([len(packet)]) + packet.ljust(31,b"\0"))
    hci(0x000A,bytes([1]))
    return "Advertising iBeacon"

applied, status, last_contact = -1, "Starting", None
running = False
while True:
    try:
        request = urllib.request.Request(URL+"/api/node",json.dumps({"name":NAME,"applied":applied,"status":status}).encode(),
                                         {"Authorization":"Bearer "+KEY,"Content-Type":"application/json"})
        with urllib.request.urlopen(request,timeout=8) as response:
            config = json.load(response)
        last_contact = time.monotonic()
        if config["revision"] != applied:
            running = config["enabled"]
            status = apply(config)
            applied = config["revision"]
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as error:
        status = str(error)
        if running and (last_contact is None or time.monotonic()-last_contact > 30):
            try:
                hci(0x000A,bytes([0]))
                running, applied = False,-1
            except (OSError, RuntimeError, subprocess.SubprocessError):
                pass
        print(status,flush=True)
    time.sleep(3)

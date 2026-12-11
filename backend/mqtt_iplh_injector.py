#!/usr/bin/env python3
"""
Standalone MQTT Data Injector (Format Payload IPLH Asli).
Mengirimkan payload JSON dengan format:
  {"ts": <nanoseconds>, "host": "<host_id>", "data": [{"key": "...", "val": "..."}, ...]}
Tanpa parameter SPS (sps.data.* dibuang semua).
"""

import json
import os
import random
import signal
import ssl
import sys
import time
from datetime import datetime

import paho.mqtt.client as mqtt
from dotenv import load_dotenv

# Load .env jika tersedia di folder backend
load_dotenv(os.path.join(os.path.dirname(__file__), '.env'))

# ==============================================================================
# PENGATURAN MQTT & HOST (Bisa diubah langsung atau lewat Environment Variable)
# ==============================================================================
MQTT_BROKER = os.environ.get('INJECTOR_MQTT_BROKER', 'mqtt-nms.mitratel.co.id')
MQTT_PORT = int(os.environ.get('INJECTOR_MQTT_PORT', 8883))
MQTT_TOPIC = os.environ.get('INJECTOR_MQTT_TOPIC', 'zabbix/pst_iplh')
MQTT_USERNAME = os.environ.get('INJECTOR_MQTT_USERNAME', 'pst_iplh')
MQTT_PASSWORD = os.environ.get('INJECTOR_MQTT_PASSWORD', 'too6Aepoh5aithae')
MQTT_SSL = os.environ.get('INJECTOR_MQTT_SSL', 'true' if MQTT_PORT == 8883 else 'false').lower() in ('1', 'true', 'yes')
MQTT_SSL_INSECURE = os.environ.get('INJECTOR_MQTT_SSL_INSECURE', 'false').lower() in ('1', 'true', 'yes')
MQTT_CA_CERTS = os.environ.get('INJECTOR_MQTT_CA_CERTS', '')
MQTT_CLIENT_ID = os.environ.get('INJECTOR_MQTT_CLIENT_ID', f'iplh_injector_{random.randint(1000, 9999)}')
PUBLISH_INTERVAL = int(os.environ.get('MQTT_PUBLISH_INTERVAL', 20))  # detik
PLN_STATE = os.environ.get('PLN_STATE', '0').strip()       # '1' = ON, '0' = OFF
GENSET_STATE = os.environ.get('GENSET_STATE', '0').strip() # '1' = ON, '0' = OFF
SPS_STATE = os.environ.get('SPS_STATE', '1').strip()       # '1' = ON, '0' = OFF

# Daftar host yang akan dikirim secara bergantian (atau set IPLH_HOST di .env untuk 1 host)
_env_host = os.environ.get('IPLH_HOST', '17TL02T0070').strip()
HOSTS_LIST = [_env_host] if _env_host else ['17TL02T0070']

# State sederhana agar nilai running hour & fuel terlihat natural
_running_hour = 124.5
_fuel_mm = 289.9
_running = True


def _handle_signal(signum, frame):
    global _running
    print(f'\n[{datetime.now().strftime("%H:%M:%S")}] Menerima sinyal stop ({signum}), menutup injector...')
    _running = False


signal.signal(signal.SIGINT, _handle_signal)
signal.signal(signal.SIGTERM, _handle_signal)


def _s(val, decimals=1):
    """Format angka ke string seperti payload IPLH asli, atau None jika None."""
    if val is None:
        return None
    if isinstance(val, int):
        return str(val)
    return f'{val:.{decimals}f}'


def generate_iplh_payload(host_index: int = 0) -> dict:
    """Generate payload JSON format IPLH (ts ns, host, data[{key, val}]) tanpa SPS."""
    global _running_hour, _fuel_mm

    host = HOSTS_LIST[host_index % len(HOSTS_LIST)]
    ts_ns = int(time.time() * 1_000_000_000)

    # --- PLN (3-Phase + kWh) ---
    pln_state = '1' if PLN_STATE == '1' else '0'
    if pln_state == '1':
        pln_vr = round(random.uniform(218.0, 224.0), 1)
        pln_vs = round(random.uniform(218.0, 224.0), 1)
        pln_vt = round(random.uniform(218.0, 224.0), 1)
        pln_ir = round(random.uniform(12.0, 18.0), 1)
        pln_is = round(random.uniform(12.0, 18.0), 1)
        pln_it = round(random.uniform(12.0, 18.0), 1)
        pln_freq = round(random.uniform(49.9, 50.1), 2)
        pln_kwh = round(((pln_vr * pln_ir) + (pln_vs * pln_is) + (pln_vt * pln_it)) / 1000.0, 2)
    else:
        pln_vr = pln_vs = pln_vt = 0.0
        pln_ir = pln_is = pln_it = 0.0
        pln_freq = 0.0
        pln_kwh = 0.0

    # --- Rectifier ---
    vbus = round(random.uniform(50.0, 54.2), 1)
    iload = round(random.uniform(5.0, 45.0), 1)
    ibat = round(random.uniform(0.5, 5.0), 1)
    irecti = round(iload + ibat, 1)
    rect_temp = round(random.uniform(31.0, 38.0), 1)
    temp_sensor = round(random.uniform(28.0, 33.5), 1)
    loadpower = round(vbus * iload, 1)  # Watt
    usedpower = round(random.uniform(20.0, 65.0), 1)  # %
    jumrecti = 6
    has_alarm = random.random() < 0.1
    jumfailrecti = 1 if has_alarm else 0
    jumnocommrecti = 0
    criticalalarm = 0
    majoralarm = 1 if has_alarm else 0
    minoralarm = 0

    # --- Genset ---
    gs_state = '1' if GENSET_STATE == '1' else '0'
    if gs_state == '1':
        _running_hour = round(_running_hour + 0.1, 1)
        _fuel_mm = max(50.0, round(_fuel_mm - 0.2, 1))
        gs_vr = round(random.uniform(218.5, 222.5), 1)
        gs_vs = round(random.uniform(218.5, 222.5), 1)
        gs_vt = round(random.uniform(218.5, 222.5), 1)
        gs_ir = round(random.uniform(10.0, 16.0), 1)
        gs_is = round(random.uniform(10.0, 16.0), 1)
        gs_it = round(random.uniform(10.0, 16.0), 1)
        gs_freq = round(random.uniform(49.9, 50.1), 1)
    else:
        gs_vr = gs_vs = gs_vt = 0.0
        gs_ir = gs_is = gs_it = 0.0
        gs_freq = 0.0
    gs_vbat = round(random.uniform(12.4, 13.8), 1)

    data = []

    def _bms_bank_entries(bank: int) -> list:
        return [
            {'key': f'bms.data.vbus_bms{bank}', 'val': _s(round(random.uniform(53.1, 53.6), 2), 2)},
            {'key': f'bms.data.icab_bms{bank}', 'val': _s(round(random.uniform(0.20, 1.50), 2), 2)},
            {'key': f'bms.data.soc_bms{bank}', 'val': _s(round(random.uniform(95.0, 100.0), 1), 1)},
            {'key': f'bms.data.soh_bms{bank}', 'val': _s(round(random.uniform(98.0, 100.0), 1), 1)},
            {'key': f'bms.data.temp_bms{bank}', 'val': _s(round(random.uniform(28.5, 31.5), 1), 1)},
        ]

    # --- BMS Bank 5..1 ---
    for bank in range(5, 0, -1):
        data.extend(_bms_bank_entries(bank))

    # --- Rectifier ---
    data.extend([
        {'key': 'rectifier.data.vbus', 'val': _s(vbus, 1)},
        {'key': 'rectifier.data.irecti', 'val': _s(irecti, 1)},
        {'key': 'rectifier.data.ibat', 'val': _s(ibat, 1)},
        {'key': 'rectifier.data.iload', 'val': _s(iload, 1)},
        {'key': 'rectifier.data.temp', 'val': _s(rect_temp, 1)},
        {'key': 'rectifier.data.usedpower', 'val': _s(usedpower, 1)},
        {'key': 'rectifier.data.loadpower', 'val': _s(loadpower, 1)},
        {'key': 'rectifier.data.jumrecti', 'val': _s(jumrecti)},
        {'key': 'rectifier.data.jumfailrecti', 'val': _s(jumfailrecti)},
        {'key': 'rectifier.data.jumnocommrecti', 'val': _s(jumnocommrecti)},
        {'key': 'rectifier.data.criticalalarm', 'val': _s(criticalalarm)},
        {'key': 'rectifier.data.majoralarm', 'val': _s(majoralarm)},
        {'key': 'rectifier.data.minoralarm', 'val': _s(minoralarm)},
        {'key': 'rectifier.data.tempsensor', 'val': _s(temp_sensor, 1)},
    ])

    # --- BMS Bank 10..6 ---
    for bank in range(10, 5, -1):
        data.extend(_bms_bank_entries(bank))

    # --- Genset ---
    data.extend([
        {'key': 'genset.data.state', 'val': gs_state},
        {'key': 'genset.data.vr', 'val': _s(gs_vr, 1)},
        {'key': 'genset.data.vs', 'val': _s(gs_vs, 1)},
        {'key': 'genset.data.vt', 'val': _s(gs_vt, 1)},
        {'key': 'genset.data.ir', 'val': _s(gs_ir, 1)},
        {'key': 'genset.data.is', 'val': _s(gs_is, 1)},
        {'key': 'genset.data.it', 'val': _s(gs_it, 1)},
        {'key': 'genset.data.freq', 'val': _s(gs_freq, 1)},
        {'key': 'genset.data.vbat', 'val': _s(gs_vbat, 1)},
        {'key': 'genset.level', 'val': _s(_fuel_mm, 1)},
        {'key': 'genset.data.rh', 'val': _s(_running_hour, 1)},
    ])

    # --- PLN ---
    data.extend([
        {'key': 'pln.data.state', 'val': pln_state},
        {'key': 'pln.data.vr', 'val': _s(pln_vr, 1)},
        {'key': 'pln.data.vs', 'val': _s(pln_vs, 1)},
        {'key': 'pln.data.vt', 'val': _s(pln_vt, 1)},
        {'key': 'pln.data.ir', 'val': _s(pln_ir, 1)},
        {'key': 'pln.data.is', 'val': _s(pln_is, 1)},
        {'key': 'pln.data.it', 'val': _s(pln_it, 1)},
        {'key': 'pln.data.freq', 'val': _s(pln_freq, 2)},
        {'key': 'pln.data.kwh', 'val': _s(pln_kwh, 2)},
    ])

    # --- SPS / MPPT Solar ---
    sps_state = '1' if SPS_STATE == '1' else '0'
    if sps_state == '1':
        data.append({'key': 'sps.data.voutscc1', 'val': _s(round(random.uniform(53.5, 54.5), 1), 1)})
        data.append({'key': 'sps.data.voutscc2', 'val': _s(round(random.uniform(53.5, 54.5), 1), 1)})
        for i in range(1, 11):
            data.append({'key': f'sps.data.vinscc{i}', 'val': _s(round(random.uniform(64.0, 75.0), 1), 1)})
        for i in range(1, 11):
            data.append({'key': f'sps.data.ioutscc{i}', 'val': _s(round(random.uniform(5.0, 15.0), 1), 1)})
    else:
        data.append({'key': 'sps.data.voutscc1', 'val': '0.0'})
        data.append({'key': 'sps.data.voutscc2', 'val': '0.0'})
        for i in range(1, 11):
            data.append({'key': f'sps.data.vinscc{i}', 'val': '0.0'})
        for i in range(1, 11):
            data.append({'key': f'sps.data.ioutscc{i}', 'val': '0.0'})
    data.append({'key': 'sps.data.state', 'val': sps_state})

    return {
        'ts': ts_ns,
        'host': host,
        'data': data,
    }


def main():
    print('=' * 60)
    print('MQTT IPLH Data Injector (Format Key-Val Lengkap + SPS)')
    print(f'Broker   : {MQTT_BROKER}:{MQTT_PORT}')
    print(f'Topic    : {MQTT_TOPIC}')
    print(f'Host(s)  : {", ".join(HOSTS_LIST)}')
    print(f'ClientID : {MQTT_CLIENT_ID}')
    print(f'Auth     : {"Yes (" + MQTT_USERNAME + ")" if MQTT_USERNAME else "No (Anonymous)"}')
    print(f'SSL/TLS  : {"Yes" + (" (Insecure)" if MQTT_SSL_INSECURE else "") if MQTT_SSL else "No"}')
    print(f'Interval : {PUBLISH_INTERVAL}s')
    print('=' * 60)

    client = mqtt.Client(client_id=MQTT_CLIENT_ID)
    if MQTT_USERNAME:
        client.username_pw_set(MQTT_USERNAME, MQTT_PASSWORD)
    if MQTT_SSL:
        if MQTT_CA_CERTS:
            client.tls_set(ca_certs=MQTT_CA_CERTS)
        else:
            client.tls_set(cert_reqs=ssl.CERT_NONE if MQTT_SSL_INSECURE else ssl.CERT_REQUIRED)
        if MQTT_SSL_INSECURE:
            client.tls_insecure_set(True)

    def on_connect(c, userdata, flags, rc):
        if rc == 0:
            print(f'[{datetime.now().strftime("%H:%M:%S")}] ✓ Connected to MQTT broker')
        else:
            print(f'[{datetime.now().strftime("%H:%M:%S")}] ✗ Connection failed (rc={rc})')

    def on_disconnect(c, userdata, rc):
        if rc != 0:
            print(f'[{datetime.now().strftime("%H:%M:%S")}] ! Disconnected (rc={rc}), reconnecting...')

    client.on_connect = on_connect
    client.on_disconnect = on_disconnect
    client.reconnect_delay_set(min_delay=2, max_delay=30)

    client.connect(MQTT_BROKER, MQTT_PORT, keepalive=60)
    client.loop_start()

    host_idx = 0
    try:
        while _running:
            payload = generate_iplh_payload(host_idx)
            msg_json = json.dumps(payload)
            result = client.publish(MQTT_TOPIC, msg_json, qos=1)
            if result.rc == mqtt.MQTT_ERR_SUCCESS:
                print(
                    f'[{datetime.now().strftime("%H:%M:%S")}] → Sent host={payload["host"]} '
                    f'({len(payload["data"])} keys, ts={payload["ts"]})'
                )
            else:
                print(f'[{datetime.now().strftime("%H:%M:%S")}] ✗ Publish failed (rc={result.rc})')

            host_idx += 1
            for _ in range(PUBLISH_INTERVAL):
                if not _running:
                    break
                time.sleep(1)
    finally:
        client.loop_stop()
        client.disconnect()
        print('MQTT IPLH Injector stopped.')


if __name__ == '__main__':
    if '--dry-run' in sys.argv:
        print(json.dumps(generate_iplh_payload(0), indent=2))
        sys.exit(0)
    main()

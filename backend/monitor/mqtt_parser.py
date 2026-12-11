import time
from .models import RectifierData


def _get_val(payload, *keys, default=None):
    """Fetch first non-None value from flat or nested dot-notation keys."""
    for key in keys:
        if key in payload and payload[key] is not None:
            return payload[key]
        if '.' in key:
            cur = payload
            found = True
            for part in key.split('.'):
                if isinstance(cur, dict) and part in cur:
                    cur = cur[part]
                else:
                    found = False
                    break
            if found and cur is not None:
                return cur
    return default


def _to_float(val, default=None):
    if val is None or val == '':
        return default
    try:
        return float(val)
    except (ValueError, TypeError):
        return default


def _to_int(val, default=None):
    if val is None or val == '':
        return default
    try:
        return int(float(val))
    except (ValueError, TypeError):
        return default


def _map_pln_status(payload):
    raw = _get_val(payload, 'pln_status', 'pln.data.state')
    if raw is None:
        return 'Normal'
    if isinstance(raw, (int, float)) or str(raw).strip() in ('0', '1'):
        return 'Normal' if int(float(raw)) == 1 else 'Blackout'
    return str(raw)


def _map_genset_status(payload):
    raw = _get_val(payload, 'genset_status', 'genset.data.state')
    if raw is None:
        return 'Mati'
    if isinstance(raw, (int, float)) or str(raw).strip() in ('0', '1'):
        return 'Hidup' if int(float(raw)) == 1 else 'Mati'
    return str(raw)


def _extract_extra_battery_banks(payload):
    """Extract BMS battery banks 4..11 if present in flat or IPLH payload."""
    pre_list = payload.get('extra_battery_banks')
    if isinstance(pre_list, list) and pre_list:
        return pre_list

    banks = []
    for idx in range(4, 12):
        v = _to_float(_get_val(payload, f'battery_bank_{idx}_voltage', f'bms.data.vbus_bms{idx}'))
        i = _to_float(_get_val(payload, f'battery_bank_{idx}_current', f'bms.data.icab_bms{idx}'))
        soc = _to_float(_get_val(payload, f'battery_bank_{idx}_soc', f'bms.data.soc_bms{idx}'))
        soh = _to_float(_get_val(payload, f'battery_bank_{idx}_soh', f'bms.data.soh_bms{idx}'))
        temp = _to_float(_get_val(payload, f'battery_bank_{idx}_temp', f'bms.data.temp_bms{idx}'))
        if any(x is not None for x in (v, i, soc, soh, temp)):
            banks.append({
                'id': idx,
                'voltage': v if v is not None else 0.0,
                'current': i if i is not None else 0.0,
                'soc': soc if soc is not None else 100.0,
                'soh': soh if soh is not None else 100.0,
                'temp': temp,
            })
    return banks


def save_mqtt_payload(payload):
    """Parse flat or IPLH dot-notation MQTT payload and persist RectifierData."""
    ts = _to_int(_get_val(payload, 'ts', 'timestamp'), default=int(time.time() * 1000))

    return RectifierData.objects.create(
        timestamp=ts,

        # Site Info
        site_name=_get_val(payload, 'site_name', default=''),
        project_id=_get_val(payload, 'project_id', default=''),
        ladder=_get_val(payload, 'ladder', default=''),
        sla=_get_val(payload, 'sla', default=''),
        status_realtime=_get_val(payload, 'status_realtime', default='Normal'),
        status_ladder=_get_val(payload, 'status_ladder', default='Normal'),
        latitude=_to_float(_get_val(payload, 'latitude')),
        longitude=_to_float(_get_val(payload, 'longitude')),

        # Environment
        door_cabinet=_get_val(payload, 'door_cabinet', default='Close'),
        battery_stolen=_get_val(payload, 'battery_stolen', default='Close'),
        temperature=_to_float(_get_val(payload, 'temperature'), default=0.0),
        humidity=_to_float(_get_val(payload, 'humidity'), default=0.0),

        # Rectifier Status
        vac_input_l1=_to_float(_get_val(payload, 'vac_input_l1'), default=0.0),
        vac_input_l2=_to_float(_get_val(payload, 'vac_input_l2'), default=0.0),
        vac_input_l3=_to_float(_get_val(payload, 'vac_input_l3')),
        vdc_output=_to_float(_get_val(payload, 'vdc_output', 'rectifier.data.vbus'), default=0.0),
        battery_current=_to_float(_get_val(payload, 'battery_current', 'rectifier.data.ibat'), default=0.0),
        iac_input_l1=_to_float(_get_val(payload, 'iac_input_l1')),
        iac_input_l2=_to_float(_get_val(payload, 'iac_input_l2')),
        iac_input_l3=_to_float(_get_val(payload, 'iac_input_l3')),
        load_current=_to_float(_get_val(payload, 'load_current', 'rectifier.data.iload'), default=0.0),
        load_power=_to_float(_get_val(payload, 'load_power', 'rectifier.data.loadpower'), default=0.0),
        pac_load_l1=_to_float(_get_val(payload, 'pac_load_l1'), default=0.0),
        pac_load_l2=_to_float(_get_val(payload, 'pac_load_l2'), default=0.0),
        pac_load_l3=_to_float(_get_val(payload, 'pac_load_l3'), default=0.0),
        rectifier_current=_to_float(_get_val(payload, 'rectifier_current', 'rectifier.data.irecti'), default=0.0),
        total_power=_to_float(_get_val(payload, 'total_power'), default=0.0),
        rectifier_temp=_to_float(_get_val(payload, 'rectifier_temp', 'rectifier.data.temp')),
        used_power=_to_float(_get_val(payload, 'used_power', 'rectifier.data.usedpower')),
        jum_recti=_to_int(_get_val(payload, 'jum_recti', 'rectifier.data.jumrecti')),
        jum_fail_recti=_to_int(_get_val(payload, 'jum_fail_recti', 'rectifier.data.jumfailrecti')),
        jum_nocomm_recti=_to_int(_get_val(payload, 'jum_nocomm_recti', 'rectifier.data.jumnocommrecti')),
        critical_alarm=_to_int(_get_val(payload, 'critical_alarm', 'rectifier.data.criticalalarm')),
        major_alarm=_to_int(_get_val(payload, 'major_alarm', 'rectifier.data.majoralarm')),
        minor_alarm=_to_int(_get_val(payload, 'minor_alarm', 'rectifier.data.minoralarm')),

        # Battery Banks 1-3
        battery_bank_1_voltage=_to_float(_get_val(payload, 'battery_bank_1_voltage', 'bms.data.vbus_bms1'), default=0.0),
        battery_bank_1_current=_to_float(_get_val(payload, 'battery_bank_1_current', 'bms.data.icab_bms1'), default=0.0),
        battery_bank_1_soc=_to_float(_get_val(payload, 'battery_bank_1_soc', 'bms.data.soc_bms1'), default=100.0),
        battery_bank_1_soh=_to_float(_get_val(payload, 'battery_bank_1_soh', 'bms.data.soh_bms1'), default=100.0),
        battery_bank_1_temp=_to_float(_get_val(payload, 'battery_bank_1_temp', 'bms.data.temp_bms1')),

        battery_bank_2_voltage=_to_float(_get_val(payload, 'battery_bank_2_voltage', 'bms.data.vbus_bms2'), default=0.0),
        battery_bank_2_current=_to_float(_get_val(payload, 'battery_bank_2_current', 'bms.data.icab_bms2'), default=0.0),
        battery_bank_2_soc=_to_float(_get_val(payload, 'battery_bank_2_soc', 'bms.data.soc_bms2'), default=100.0),
        battery_bank_2_soh=_to_float(_get_val(payload, 'battery_bank_2_soh', 'bms.data.soh_bms2'), default=100.0),
        battery_bank_2_temp=_to_float(_get_val(payload, 'battery_bank_2_temp', 'bms.data.temp_bms2')),

        battery_bank_3_voltage=_to_float(_get_val(payload, 'battery_bank_3_voltage', 'bms.data.vbus_bms3'), default=0.0),
        battery_bank_3_current=_to_float(_get_val(payload, 'battery_bank_3_current', 'bms.data.icab_bms3'), default=0.0),
        battery_bank_3_soc=_to_float(_get_val(payload, 'battery_bank_3_soc', 'bms.data.soc_bms3'), default=100.0),
        battery_bank_3_soh=_to_float(_get_val(payload, 'battery_bank_3_soh', 'bms.data.soh_bms3'), default=100.0),
        battery_bank_3_temp=_to_float(_get_val(payload, 'battery_bank_3_temp', 'bms.data.temp_bms3')),

        extra_battery_banks=_extract_extra_battery_banks(payload),

        # Battery Status
        backup_duration=_to_int(_get_val(payload, 'backup_duration')),
        time_remaining=_to_int(_get_val(payload, 'time_remaining')),
        battery_status=_get_val(payload, 'battery_status', default='Standby'),
        start_backup=_get_val(payload, 'start_backup', default='No data'),
        soc_avg=_to_float(_get_val(payload, 'soc_avg'), default=100.0),

        # Modules Status
        modules_status=_get_val(payload, 'modules_status', default=[]),

        # Power Meter PLN (AC)
        pln_voltage=_to_float(_get_val(payload, 'pln_voltage', 'pln.data.vr'), default=220.0),
        pln_voltage_l2=_to_float(_get_val(payload, 'pln_voltage_l2', 'pln.data.vs')),
        pln_voltage_l3=_to_float(_get_val(payload, 'pln_voltage_l3', 'pln.data.vt')),
        pln_current=_to_float(_get_val(payload, 'pln_current', 'pln.data.ir'), default=15.0),
        pln_current_l2=_to_float(_get_val(payload, 'pln_current_l2', 'pln.data.is')),
        pln_current_l3=_to_float(_get_val(payload, 'pln_current_l3', 'pln.data.it')),
        pln_frequency=_to_float(_get_val(payload, 'pln_frequency', 'pln.data.freq'), default=50.0),
        pln_kwh=_to_float(_get_val(payload, 'pln_kwh', 'pln.data.kwh')),
        pln_status=_map_pln_status(payload),

        # Genset & Fuel
        genset_status=_map_genset_status(payload),
        genset_voltage=_to_float(_get_val(payload, 'genset_voltage', 'genset.data.vr'), default=0.0),
        genset_voltage_l2=_to_float(_get_val(payload, 'genset_voltage_l2', 'genset.data.vs')),
        genset_voltage_l3=_to_float(_get_val(payload, 'genset_voltage_l3', 'genset.data.vt')),
        genset_current=_to_float(_get_val(payload, 'genset_current', 'genset.data.ir'), default=0.0),
        genset_current_l2=_to_float(_get_val(payload, 'genset_current_l2', 'genset.data.is')),
        genset_current_l3=_to_float(_get_val(payload, 'genset_current_l3', 'genset.data.it')),
        genset_frequency=_to_float(_get_val(payload, 'genset_frequency'), default=0.0),
        genset_running_hour=_to_float(_get_val(payload, 'genset_running_hour', 'genset.data.rh')),
        fuel_level_liter=_to_float(_get_val(payload, 'fuel_level_liter'), default=120.0),
        fuel_level_mm=_to_float(_get_val(payload, 'fuel_level_mm', 'genset.level', 'genset.data.level')),
        fuel_capacity_liter=_to_float(_get_val(payload, 'fuel_capacity_liter'), default=200.0),

        # MPPT Solar Panel (DC) - kept as-is
        mppt_pv_voltage=_to_float(_get_val(payload, 'mppt_pv_voltage'), default=65.0),
        mppt_pv_current=_to_float(_get_val(payload, 'mppt_pv_current'), default=12.0),
        mppt_pv_power=_to_float(_get_val(payload, 'mppt_pv_power'), default=780.0),
        mppt_daily_energy=_to_float(_get_val(payload, 'mppt_daily_energy'), default=4.8),
    )

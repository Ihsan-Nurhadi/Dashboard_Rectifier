#!/usr/bin/env python3
"""
Standalone MQTT Listener - Runs as separate Docker service
Listens to MQTT and saves data to PostgreSQL database
"""
import os
import sys
import json
import django
import logging
import random

# Setup Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'rectifier_monitor.settings_production')
django.setup()

import paho.mqtt.client as mqtt
from django.conf import settings

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

def on_connect(client, userdata, flags, rc):
    if rc == 0:
        logger.info(f"✓ Connected to MQTT Broker: {settings.MQTT_BROKER}")
        client.subscribe(settings.MQTT_TOPIC)
        logger.info(f"✓ Subscribed to topic: {settings.MQTT_TOPIC}")
    else:
        logger.error(f"✗ Failed to connect, return code: {rc}")

def on_message(client, userdata, msg):
    try:
        from monitor.mqtt_parser import save_mqtt_payload

        payload = json.loads(msg.payload.decode())
        logger.info("Received MQTT message")

        saved = save_mqtt_payload(payload)
        logger.info(f"✓ Data saved to database - Site: {saved.site_name} VDC: {saved.vdc_output}V")
        
    except json.JSONDecodeError as e:
        logger.error(f"✗ Failed to decode JSON: {e}")
    except Exception as e:
        logger.error(f"✗ Error saving data: {e}")

def on_disconnect(client, userdata, rc):
    logger.warning(f"Disconnected from broker (rc={rc}), will auto-reconnect...")

def main():
    logger.info("=" * 50)
    logger.info("MQTT Listener Service Starting...")
    logger.info("=" * 50)
    
    client_id = f"{settings.MQTT_CLIENT_ID}_{random.randint(1000,9999)}"
    client = mqtt.Client(client_id=client_id)
    
    if hasattr(settings, 'MQTT_USERNAME') and settings.MQTT_USERNAME:
        client.username_pw_set(settings.MQTT_USERNAME, settings.MQTT_PASSWORD)
    
    client.on_connect = on_connect
    client.on_message = on_message
    client.on_disconnect = on_disconnect
    
    # Auto reconnect
    client.reconnect_delay_set(min_delay=1, max_delay=30)
    
    try:
        logger.info(f"Connecting to {settings.MQTT_BROKER}:{settings.MQTT_PORT}...")
        client.connect(settings.MQTT_BROKER, settings.MQTT_PORT, 60)
        client.loop_forever()  # Blocking - keeps listener running
    except KeyboardInterrupt:
        logger.info("Stopping MQTT Listener...")
        client.disconnect()
    except Exception as e:
        logger.error(f"Fatal error: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()

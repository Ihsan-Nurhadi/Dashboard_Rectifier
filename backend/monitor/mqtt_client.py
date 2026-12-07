import json
import logging
import paho.mqtt.client as mqtt
from django.conf import settings
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from .models import RectifierData
from .mqtt_parser import save_mqtt_payload

logger = logging.getLogger(__name__)

class MQTTClient:
    """MQTT Client untuk subscribe data rectifier"""
    
    def __init__(self):
        self.client = mqtt.Client(client_id=settings.MQTT_CLIENT_ID)
        self.client.on_connect = self.on_connect
        self.client.on_message = self.on_message
        self.client.on_disconnect = self.on_disconnect
        self.channel_layer = get_channel_layer()
        
    def on_connect(self, client, userdata, flags, rc):
        """Callback ketika koneksi ke broker berhasil"""
        if rc == 0:
            logger.info(f"Connected to MQTT Broker: {settings.MQTT_BROKER}")
            client.subscribe(settings.MQTT_TOPIC)
            logger.info(f"Subscribed to topic: {settings.MQTT_TOPIC}")
        else:
            logger.error(f"Failed to connect to MQTT Broker, return code: {rc}")
    
    def on_disconnect(self, client, userdata, rc):
        """Callback ketika disconnect dari broker"""
        if rc != 0:
            logger.warning("Unexpected disconnection from MQTT Broker")
    
    def on_message(self, client, userdata, msg):
        """Callback ketika menerima message dari MQTT"""
        try:
            # Parse JSON payload
            payload = json.loads(msg.payload.decode())
            logger.info(f"Received message from MQTT")
            
            # Extract and save data (supports both flat and IPLH dot-notation payloads)
            ts = payload.get('ts')
            rectifier_data = save_mqtt_payload(payload)
            
            logger.info(f"Data saved to database: {rectifier_data.id}")
            
            # Broadcast to WebSocket clients (if available)
            try:
                if self.channel_layer:
                    async_to_sync(self.channel_layer.group_send)(
                        'rectifier_data',
                        {
                            'type': 'rectifier_update',
                            'data': {
                                'timestamp': ts,
                                'site_name': payload.get('site_name', ''),
                                'vdc_output': payload.get('vdc_output', 0),
                                'load_current': payload.get('load_current', 0),
                                'temperature': payload.get('temperature', 0),
                                'status_realtime': payload.get('status_realtime', 'Normal'),
                            }
                        }
                    )
                    logger.info("Data broadcasted to WebSocket clients")
                else:
                    logger.debug("WebSocket channel layer not available (OK - using REST API polling)")
            except Exception as ws_error:
                logger.warning(f"WebSocket broadcast failed (OK - using REST API polling): {ws_error}")
            
        except json.JSONDecodeError as e:
            logger.error(f"Failed to decode JSON: {e}")
        except Exception as e:
            logger.error(f"Error processing message: {e}")
    
    def connect(self):
        """Koneksi ke MQTT broker"""
        try:
            self.client.connect(settings.MQTT_BROKER, settings.MQTT_PORT, 60)
            self.client.loop_start()
            logger.info("MQTT Client started")
        except Exception as e:
            logger.error(f"Failed to start MQTT client: {e}")
    
    def disconnect(self):
        """Disconnect dari MQTT broker"""
        self.client.loop_stop()
        self.client.disconnect()
        logger.info("MQTT Client stopped")

# Global MQTT client instance
mqtt_client = None

def start_mqtt_client():
    """Start MQTT client"""
    global mqtt_client
    if mqtt_client is None:
        mqtt_client = MQTTClient()
        mqtt_client.connect()
    return mqtt_client

def stop_mqtt_client():
    """Stop MQTT client"""
    global mqtt_client
    if mqtt_client is not None:
        mqtt_client.disconnect()
        mqtt_client = None

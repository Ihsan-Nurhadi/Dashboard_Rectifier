# Generated to add IPLH MQTT parameters (PLN 3-phase & kWh, Rectifier alarms/temp/qty, BMS temp & banks 4-9, Genset 3-phase/RH/mm)

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('monitor', '0002_add_power_sources'),
    ]

    operations = [
        # Rectifier extra parameters
        migrations.AddField(
            model_name='rectifierdata',
            name='rectifier_temp',
            field=models.FloatField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='rectifierdata',
            name='used_power',
            field=models.FloatField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='rectifierdata',
            name='jum_recti',
            field=models.IntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='rectifierdata',
            name='jum_fail_recti',
            field=models.IntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='rectifierdata',
            name='jum_nocomm_recti',
            field=models.IntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='rectifierdata',
            name='critical_alarm',
            field=models.IntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='rectifierdata',
            name='major_alarm',
            field=models.IntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='rectifierdata',
            name='minor_alarm',
            field=models.IntegerField(blank=True, null=True),
        ),
        # Battery bank 1-3 temperature & banks 4-9 JSON
        migrations.AddField(
            model_name='rectifierdata',
            name='battery_bank_1_temp',
            field=models.FloatField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='rectifierdata',
            name='battery_bank_2_temp',
            field=models.FloatField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='rectifierdata',
            name='battery_bank_3_temp',
            field=models.FloatField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='rectifierdata',
            name='extra_battery_banks',
            field=models.JSONField(blank=True, default=list),
        ),
        # PLN 3-phase & kWh
        migrations.AddField(
            model_name='rectifierdata',
            name='pln_voltage_l2',
            field=models.FloatField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='rectifierdata',
            name='pln_voltage_l3',
            field=models.FloatField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='rectifierdata',
            name='pln_current_l2',
            field=models.FloatField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='rectifierdata',
            name='pln_current_l3',
            field=models.FloatField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='rectifierdata',
            name='pln_kwh',
            field=models.FloatField(blank=True, null=True),
        ),
        # Genset 3-phase, running hour & fuel mm
        migrations.AddField(
            model_name='rectifierdata',
            name='genset_voltage_l2',
            field=models.FloatField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='rectifierdata',
            name='genset_voltage_l3',
            field=models.FloatField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='rectifierdata',
            name='genset_current_l2',
            field=models.FloatField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='rectifierdata',
            name='genset_current_l3',
            field=models.FloatField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='rectifierdata',
            name='genset_running_hour',
            field=models.FloatField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='rectifierdata',
            name='fuel_level_mm',
            field=models.FloatField(blank=True, null=True),
        ),
    ]

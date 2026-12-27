#include <Wire.h>
#include <Adafruit_Sensor.h>
#include <Adafruit_MPU6050.h>

Adafruit_MPU6050 mpu;

void setup() {
  Serial.begin(9600);
  if (!mpu.begin(0x68)) {
    Serial.println("YOK");
    return;
  }
  Serial.println("OK");
}

void loop() {
  sensors_event_t accel, gyro, temp;
  mpu.getEvent(&accel, &gyro, &temp);
  Serial.print(accel.acceleration.x, 2);
  Serial.print(",");
  Serial.print(accel.acceleration.y, 2);
  Serial.print(",");
  Serial.println(accel.acceleration.z, 2);
  delay(100);
}

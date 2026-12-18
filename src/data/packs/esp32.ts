import type { TopicPack } from '../../types';

export const esp32Pack: TopicPack = {
  id: 'esp32',
  title: 'ESP32 Firmware Development',
  subtitle: 'Ship embedded firmware with ESP-IDF, from GPIO to OTA.',
  description:
    'A practice-first path for developers who know C and want to build working ESP32 firmware: ESP-IDF toolchain and build system, GPIO and buses, FreeRTOS tasks, Wi-Fi/MQTT, NVS, OTA, and the debugging and power work needed for production.',
  keywords: [
    'esp32',
    'esp-idf',
    'esp idf',
    'esp32-s3',
    'esp32-c3',
    'freertos',
    'embedded firmware',
    'embedded development',
    'firmware development',
    'iot firmware',
    '嵌入式固件',
    '固件开发',
    '单片机',
    'ESP32 固件开发',
  ],
  category: 'Development',
  level: 'Intermediate',
  tags: ['ESP32', 'ESP-IDF', 'FreeRTOS', 'Embedded'],
  stages: [
    {
      title: 'Hardware and toolchain',
      summary:
        'Choose the right ESP32 variant and pinout, install ESP-IDF, and complete a build → flash → serial-log loop.',
      concepts: [
        {
          title: 'Chip variants and pin constraints',
          summary:
            'Compare ESP32, ESP32-S3 and ESP32-C3 cores, memory and radios, and avoid GPIOs reserved for flash, PSRAM or boot strapping.',
          paragraphs: [
            'ESP32 variants are different MCUs, not just packages. Classic ESP32 uses dual Xtensa LX6 cores with Wi-Fi and Bluetooth Classic; ESP32-S3 uses LX7 cores and adds USB-OTG and vector instructions; ESP32-C3 is a single-core RISC-V part for cost-sensitive Wi-Fi/BLE designs. Compare SRAM, PSRAM options, radios, USB and peripheral counts before choosing a module.',
            'Some pins are unavailable in practice: GPIO 6–11 are usually wired to SPI flash on classic ESP32, GPIO 34–39 are input-only with no internal pull-ups, and strapping pins such as GPIO 0, 2, 12 and 15 are sampled at reset. Check the module datasheet and board schematic before assigning peripherals, and keep a pin budget table with direction, voltage, pull resistor and boot-time state.',
          ],
          practice:
            'Pick your board, run esptool.py flash_id to read the chip and flash size, and fill a pin budget table for 6 GPIOs with input-only, strapping and reserved-pin flags.',
          why: 'Reusing a flash or strapping pin creates failures that look like software bugs; a pin budget catches them before you wire the board.',
        },
        {
          title: 'Install ESP-IDF and flash the first app',
          summary:
            'Install ESP-IDF and its Python environment, export it in every shell, then build, flash and monitor a project with idf.py.',
          paragraphs: [
            'Install ESP-IDF with the Espressif installer or install.sh / install.bat, then run export.sh (export.bat on Windows) in every new shell. Check idf.py --version before debugging a build failure; a missing export is the most common cause of “command not found” and mixed Python environments.',
            'A typical loop is idf.py create-project demo → idf.py set-target esp32s3 → idf.py menuconfig → idf.py build → idf.py -p COM5 flash monitor. If flashing fails, hold BOOT while pressing EN to enter the ROM bootloader, then run esptool.py --port COM5 flash_id to verify the serial port, chip and flash size.',
          ],
          practice:
            'From an empty project, set the target, build, flash and capture the boot log. Save the exact commands and the ESP-IDF version line from the first boot.',
          why: 'A reproducible flash-and-log loop rules out toolchain and wiring problems before you add peripherals.',
          resources: [
            {
              label: 'ESP-IDF — Get Started',
              url: 'https://docs.espressif.com/projects/esp-idf/en/stable/esp32/get-started/index.html',
            },
          ],
        },
        {
          title: 'Project layout and build system',
          summary:
            'Understand CMakeLists.txt, components, sdkconfig and menuconfig, and why a new source file may never be linked.',
          paragraphs: [
            'An ESP-IDF project has a top-level CMakeLists.txt, a main component and optional components. New .c/.cpp files must be listed in a component’s SRCS or added with idf.py create-component; otherwise the file exists but is never linked, producing confusing “undefined reference” errors.',
            'sdkconfig is generated from Kconfig options in menuconfig. Keep team defaults in sdkconfig.defaults, leave build/ out of version control, and use idf.py size / size-components to watch flash and RAM. Log through ESP_LOGI/W/E with a TAG so serial output can be filtered by module and level.',
          ],
          practice:
            'Create a component named blink, call a function from app_main, and show that removing the source from SRCS breaks the link. Restore it and check the component appears in idf.py size-components.',
          why: 'Clear component boundaries keep drivers and business logic testable; understand the build before your project grows into one giant main.c.',
        },
      ],
    },
    {
      title: 'GPIO, buses and timing',
      summary:
        'Drive digital I/O and interrupts, choose between UART/I2C/SPI, and use ADC, timers and PWM with ESP-IDF drivers.',
      code: {
        language: 'c',
        label: 'Configure one GPIO output with ESP-IDF',
        code: `#include "driver/gpio.h"
#define LED_GPIO GPIO_NUM_2

void led_init(void) {
    gpio_config_t io = {
        .pin_bit_mask = 1ULL << LED_GPIO,
        .mode = GPIO_MODE_OUTPUT,
    };
    ESP_ERROR_CHECK(gpio_config(&io));
}

void led_set(bool on) {
    ESP_ERROR_CHECK(gpio_set_level(LED_GPIO, on ? 1 : 0));
}`,
      },
      concepts: [
        {
          title: 'GPIO, pull-ups and interrupts',
          summary:
            'Configure direction, pull resistors and interrupts, debounce buttons, and keep ISRs short by handing work to a task.',
          paragraphs: [
            'Use gpio_config() to set direction, pull-up/down and interrupt type per pin. A button usually needs a pull-up, an active-low edge and an ISR that only sends a task notification or queue item; debounce for 20–50 ms in the task instead of assuming every edge is one press.',
            'Classic ESP32 GPIO 34–39 are input-only with no internal pull-ups, and some pins are reserved for flash, PSRAM or boot strapping. Use a transistor or driver for relays and motors, and verify the pin current limit before connecting a load directly.',
          ],
          practice:
            'Wire a button and LED: let an interrupt wake a task, debounce for 30 ms there, and log each press with a timestamp. Confirm that holding the button does not emit a burst of events.',
          why: 'GPIO is where firmware meets real hardware; correct interrupt and debounce handling prevents flaky behaviour later in sensors and networking.',
          resources: [
            {
              label: 'ESP-IDF — GPIO API',
              url: 'https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/gpio.html',
            },
          ],
        },
        {
          title: 'UART, I2C and SPI',
          summary:
            'Pick the right serial bus and understand timing, addressing and error symptoms: UART is point-to-point, I2C needs pull-ups, SPI needs mode and chip-select discipline.',
          paragraphs: [
            'UART is asynchronous and point-to-point; both ends must agree on baud rate, framing and flow control. I2C uses SDA/SCL with pull-ups and a 7-bit address; missing pull-ups or a wrong address show up as NACKs and timeouts. SPI is clocked and much faster, but CPOL/CPHA, clock speed and chip-select handling must match the peripheral.',
            'Prefer the ESP-IDF bus/master drivers instead of bit-banging high-speed buses. Scan I2C addresses and read a device ID (WHO_AM_I) before doing application reads; for SPI, start with a simple ID or loopback transaction to separate wiring problems from protocol problems.',
          ],
          practice:
            'Connect one I2C sensor and one SPI peripheral (or a SPI loopback). Read a device ID from each and explain what a NACK, a timeout or a stuck MISO line would mean.',
          why: 'Most sensors, displays and radio modules use these three buses; reading their errors correctly saves hours of swapping drivers.',
        },
        {
          title: 'ADC, timers and PWM',
          summary:
            'Read analog inputs with calibration, generate CPU-independent PWM with LEDC, and keep timer callbacks short.',
          paragraphs: [
            'ESP32 ADCs are nonlinear and noisy; set the attenuation range and use calibration or the newer oneshot API. For accurate measurements use an external ADC. LEDC generates PWM independently of the CPU: set a timer (frequency/resolution) and a channel (duty), then route the channel to a pin.',
            'Hardware timers and esp_timer callbacks are for short periodic work. Never block, allocate large buffers or call networking inside a callback; notify a task instead. Keep background work out of ISRs and timer callbacks so Wi-Fi and other real-time tasks still get CPU time.',
          ],
          practice:
            'Read a potentiometer with calibrated ADC, map it to LEDC duty and print five values. Then toggle a GPIO at 1 Hz with a timer and verify the period with an LED or logic analyzer.',
          why: 'Analog sampling and actuator control let a device sense and act on its environment; misunderstanding timing or ADC limits leads to unstable behaviour.',
        },
      ],
    },
    {
      title: 'FreeRTOS, networking and storage',
      summary:
        'Structure firmware as cooperating tasks, connect over Wi-Fi with MQTT or HTTP, and persist configuration and updates safely.',
      concepts: [
        {
          title: 'Tasks, queues and priorities',
          summary:
            'Split work into a small set of FreeRTOS tasks with explicit stacks and priorities, pass data through queues, and avoid blocking in ISRs.',
          paragraphs: [
            'Start with a few clear responsibilities: sampling, control, networking and logging. Each task has a stack size and priority; check stack high-water marks with uxTaskGetStackHighWaterMark instead of guessing, and give control loops priority over logging.',
            'Queues copy fixed-size structs between tasks; document buffer ownership. An ISR must not block or allocate memory, so use a task notification or zero-timeout queue send and do the work in a task. Use vTaskDelayUntil for fixed-rate loops and keep mutex-protected regions short and free of network waits.',
          ],
          practice:
            'Build a sampling task that sends a struct every 100 ms through a queue and a logging task that prints it and toggles an LED. Run at two priority levels and record stack usage and timing jitter.',
          why: 'A reliable firmware is a set of cooperating tasks, not one giant loop; bad task boundaries make networking and low-power work fight each other.',
        },
        {
          title: 'Wi-Fi, MQTT and HTTP',
          summary:
            'Join Wi-Fi as a station, handle disconnect events with bounded retries, and use MQTT or HTTPS with timeouts and unique client IDs.',
          paragraphs: [
            'Initialize NVS, esp_netif, the default event loop and the Wi-Fi driver, then create a station interface and wait for IP_EVENT_STA_GOT_IP. On WIFI_EVENT_STA_DISCONNECTED use bounded exponential backoff instead of a tight reconnect loop, and notify application tasks through an event group or task notification.',
            'MQTT fits periodic telemetry and commands: use a unique client ID, handle disconnects, and size buffers for the largest payload. For request/response APIs use esp_http_client with certificate verification. Set a timeout on every network call; one blocked network task can stall the whole device.',
          ],
          practice:
            'Connect the board to Wi-Fi and publish a JSON message with device_id, uptime and a sensor value to a public broker every 5 seconds. Then power off the router and record reconnect logs and recovery time.',
          why: 'Networking lets you observe and command devices remotely, but networks fail; without reconnect and timeout handling a device looks dead in the field.',
        },
        {
          title: 'NVS, filesystem and OTA',
          summary:
            'Store small configuration in NVS, larger data on a filesystem, and make OTA safe with verification, rollback and version tracking.',
          paragraphs: [
            'NVS is a wear-levelled key/value store for calibration, settings and credentials. Check return codes, handle ESP_ERR_NVS_NOT_FOUND on first boot and avoid rewriting the same key in a tight loop. Use FATFS or LittleFS on a dedicated partition for larger files, keep write rates low and make critical updates power-loss safe.',
            'OTA downloads an image to the inactive OTA partition, verifies it and switches the boot partition. Enable CONFIG_BOOTLOADER_APP_ROLLBACK_ENABLE and call esp_ota_mark_app_valid_cancel_rollback after a successful self-test so a bad image can roll back.',
          ],
          practice:
            'Increment a boot counter in NVS on every boot, then update the firmware over OTA and verify the version string changes. Upload a deliberately broken image and confirm rollback restores the previous version.',
          why: 'Persistent configuration and field upgrades separate a prototype from a product; without them every bug requires physical access.',
          resources: [
            {
              label: 'ESP-IDF — OTA',
              url: 'https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/system/ota.html',
            },
          ],
        },
      ],
    },
    {
      title: 'Debugging, power and production',
      summary:
        'Use logs, watchdog and crash analysis, measure real power draw, and add the tests and diagnostics needed for production.',
      concepts: [
        {
          title: 'Logging, assertions and crash analysis',
          summary:
            'Use log levels and tags, place ESP_ERROR_CHECK and configASSERT deliberately, and decode backtraces/core dumps from the matching build.',
          paragraphs: [
            'Set a sensible CONFIG_LOG_DEFAULT_LEVEL and give each module a TAG. On a panic the UART prints the task, registers and backtrace; keep symbols from the exact build and decode addresses with addr2line. Enable core dump to a partition or UART when field crashes need post-mortem data.',
            'Use ESP_ERROR_CHECK for unrecoverable initialization failures and return error codes for recoverable ones. Feed the watchdog only when the system is healthy; a task that blocks forever should trigger a reset rather than a silent hang.',
          ],
          practice:
            'Trigger a deliberate panic in a test build, decode the backtrace with addr2line and fix the line. Then block a task, enable the task watchdog and verify it resets and reports the offending task.',
          why: 'When a device is in the field, logs, matching symbols and crash dumps are the only evidence you have.',
        },
        {
          title: 'Power profiling and low-power modes',
          summary:
            'Measure real current draw, separate radio/CPU/sleep contributions, and choose light or deep sleep for battery-powered devices.',
          paragraphs: [
            'Measure current in series with a meter or power profiler, not from the datasheet. Wi-Fi bursts often dominate average current, so shorten wake time and reduce publish frequency before tuning MCU sleep.',
            'Light sleep keeps RAM and resumes quickly; deep sleep loses RAM except RTC memory and restarts from the bootloader. Wake with a timer or GPIO, disable unused peripherals and power domains, and estimate battery life from measured current × time per cycle.',
          ],
          practice:
            'Measure average current with Wi-Fi off, connected idle and transmitting. Then enable timer-woken deep sleep and compare the 10-minute average and estimated battery life.',
          why: 'In battery products, correct behaviour is only half the job; without measurement you cannot control runtime or prove sleep actually works.',
        },
        {
          title: 'Testing and production basics',
          summary:
            'Keep hardware access behind testable interfaces, add self-test/diagnostic commands, and plan versioning, factory test and provisioning.',
          paragraphs: [
            'Put hardware access behind thin driver interfaces so logic can be unit-tested with mocks on the host and with Unity tests on the target. Keep build, static checks and host tests in CI before flashing hardware.',
            'Add self-test and diagnostic commands for flash, sensors, buttons, radio coexistence and version information. For production, pin the toolchain, embed the git commit and firmware version, and plan OTA rollback, factory reset and certificate/device identity provisioning.',
          ],
          practice:
            'Add version and selftest commands to a diagnostic console: print firmware version, git SHA, heap usage and one sensor reading, and document the pass/fail criteria for each check.',
          why: 'Testable, diagnosable and traceable firmware is what makes a production run possible; otherwise every field issue is guesswork.',
        },
      ],
    },
  ],
  quiz: [
    {
      question: 'On classic ESP32, which GPIO group is input-only and has no internal pull-ups?',
      options: ['GPIO 0–3', 'GPIO 6–11', 'GPIO 34–39', 'GPIO 25–27'],
      answer: 2,
      explanation:
        'GPIO 34–39 are input-only on classic ESP32 and have no internal pull-ups. GPIO 6–11 are normally connected to external SPI flash and should not be used as general-purpose I/O.',
    },
    {
      question: 'After idf.py set-target esp32s3, which command changes project options?',
      options: ['idf.py build', 'idf.py menuconfig', 'idf.py flash', 'idf.py monitor'],
      answer: 1,
      explanation:
        'set-target selects the chip and generates target-specific sdkconfig; menuconfig edits Kconfig options. build, flash and monitor compile, flash and open the serial monitor.',
    },
    {
      question: 'Why should a GPIO interrupt handler avoid slow work?',
      options: [
        'ISRs cannot access global variables',
        'An ISR must be short and must not block; use a task notification or queue to hand work to a task',
        'ISRs run only on the second CPU core',
        'ESP-IDF forbids GPIO access inside interrupts',
      ],
      answer: 1,
      explanation:
        'An ISR interrupts normal tasks; long work increases interrupt latency and hurts real-time behaviour. Keep the ISR short and defer processing to a task with a notification or queue.',
    },
    {
      question: 'Which storage is intended for small calibration settings on ESP32?',
      options: ['FATFS filesystem', 'NVS', 'Hard-coded constants in source', 'RTC memory only'],
      answer: 1,
      explanation:
        'NVS stores small key/value data with wear levelling and is a good fit for calibration and settings. FATFS is for larger files, hard-coded values cannot be updated in the field, and RTC memory is lost on power removal.',
    },
    {
      question: 'How do you reduce the risk of a bad OTA image bricking a device?',
      options: [
        'Disable image verification to boot faster',
        'Enable app rollback and mark the new app valid after a successful self-test',
        'Run the update on every boot',
        'Make the OTA partition read-only',
      ],
      answer: 1,
      explanation:
        'Enable CONFIG_BOOTLOADER_APP_ROLLBACK_ENABLE and call esp_ota_mark_app_valid_cancel_rollback after the self-test passes. If the new image never becomes valid, the bootloader rolls back to the previous app.',
    },
  ],
  resources: [
    {
      label: 'ESP-IDF Programming Guide',
      url: 'https://docs.espressif.com/projects/esp-idf/en/stable/esp32/index.html',
    },
    { label: 'ESP-IDF GitHub', url: 'https://github.com/espressif/esp-idf' },
    {
      label: 'ESP-IDF — GPIO API',
      url: 'https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/gpio.html',
    },
    {
      label: 'ESP-IDF — OTA',
      url: 'https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/system/ota.html',
    },
    {
      label: 'Espressif technical documents',
      url: 'https://www.espressif.com/en/support/documents/technical-documents',
    },
  ],
};

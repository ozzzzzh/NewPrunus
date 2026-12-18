import type { ZhCuratedPack } from './types';

export const esp32ZhPack: ZhCuratedPack = {
  id: 'esp32',
  title: 'ESP32 固件开发',
  subtitle: '从 ESP-IDF 工程、GPIO 与外设，一路做到 FreeRTOS、联网与 OTA。',
  description:
    '面向具备 C 语言基础、希望真正写出可用固件的开发者：用 ESP-IDF 跑通工具链和启动流程，掌握 GPIO、中断、UART/I2C/SPI、ADC/PWM，使用 FreeRTOS 任务与队列组织程序，并完成 Wi-Fi、MQTT/HTTP、NVS 与 OTA；最后补齐日志、崩溃分析、功耗测量和量产准备。',
  level: 'Intermediate',
  category: 'Development',
  tags: ['ESP32', 'ESP-IDF', 'FreeRTOS', '嵌入式固件'],
  stages: [
    {
      title: '硬件选型与开发环境',
      summary:
        '认识 ESP32 系列芯片的资源与引脚限制，搭好 ESP-IDF 工具链，并跑通编译、烧写和串口日志的完整闭环。',
      concepts: [
        {
          title: 'ESP32 系列芯片与引脚约束',
          summary:
            '区分 ESP32、ESP32-S3 与 ESP32-C3 的内核、内存和外设差异，避开 Flash、PSRAM 与启动配置占用的引脚。',
          paragraphs: [
            'ESP32 家族不是同一颗芯片的不同封装。经典 ESP32 使用双核 Xtensa LX6，带 Wi-Fi 和经典蓝牙；ESP32-S3 升级到 LX7 并支持原生 USB-OTG 与向量指令，适合摄像头、语音等场景；ESP32-C3 是单核 RISC-V，适合对成本和体积敏感的 Wi-Fi/BLE 设备。选型时要同时比较 SRAM、PSRAM 选项、无线能力、USB 与外设数量。',
            '并非所有 GPIO 都能自由使用。经典 ESP32 的 GPIO 6–11 通常连接片外 SPI Flash，GPIO 34–39 只能输入且没有内部上下拉；GPIO 0、2、12、15 等启动配置引脚在复位时会被采样，外部电路不能强行拉错电平。具体限制要以模组数据手册和开发板原理图为准。',
            '从第一天起维护一张引脚预算表：信号名、方向、电平、是否上下拉、复位时状态和复用功能。它能在画板前就发现“烧录后能运行、断电重启就失效”这类问题。',
          ],
          practice:
            '选定一块手上的开发板：用 esptool.py flash_id 读出芯片型号与 Flash 容量，整理一张 Markdown 表格，列出计划使用的 6 个 GPIO、用途、可用性（是否仅输入、是否影响启动、有无上下拉）以及供电方式。',
          why: '选错型号或把 Flash/启动引脚当普通 IO 使用，故障往往看起来像软件 bug；引脚预算表能在硬件阶段就排除这些问题。',
        },
        {
          title: '搭建 ESP-IDF 工具链并跑通第一个工程',
          summary:
            '安装 ESP-IDF、导出环境变量，用 idf.py 完成建工程、选目标、编译、烧写和串口监视。',
          paragraphs: [
            '使用 Espressif 官方安装器或 install.sh / install.bat 安装 ESP-IDF 及其 Python 环境。每开一个新终端都要先执行 export.sh（Windows 为 export.bat），再用 idf.py --version 确认版本；否则经常会遇到命令找不到或 Python 依赖混用。',
            '一次典型流程是：idf.py create-project demo → idf.py set-target esp32s3 → idf.py menuconfig → idf.py build → idf.py -p COM5 flash monitor。set-target 会选定芯片并生成对应的 sdkconfig；menuconfig 修改的配置也写入同一个 sdkconfig。Linux 下如果串口没有权限，把当前用户加入 dialout 组后重新登录。',
            '烧写失败时先让板子进入下载模式（按住 BOOT 再按一下 EN），确认串口号和线材，再用 esptool.py --port COM5 flash_id 检查芯片与 Flash 是否可识别。串口监视器看到启动日志，才说明工具链和硬件链路真正打通。',
          ],
          practice:
            '在自己的开发板上完成一次从零到启动日志的完整流程：创建空工程、设置目标、编译、烧写并打开串口监视器，把使用的命令和启动日志中 ESP-IDF 版本行记录到笔记。',
          why: '工具链是后续所有外设、网络和 OTA 工作的前提；一次可复现的烧写流程能排除大多数环境问题。',
          resources: [
            {
              label: 'ESP-IDF — Get Started',
              url: 'https://docs.espressif.com/projects/esp-idf/en/stable/esp32/get-started/index.html',
            },
          ],
        },
        {
          title: '工程结构与构建系统',
          summary:
            '理解 CMakeLists.txt、组件、sdkconfig 和 menuconfig 的关系，知道新增源码为什么会“没参与编译”。',
          paragraphs: [
            'ESP-IDF 工程由顶层 CMakeLists.txt、main 组件（main/CMakeLists.txt）和可选组件组成。新增 .c/.cpp 文件后，必须在组件的 CMakeLists 中把源文件加入 SRCS，或者用 idf.py create-component 创建组件；否则文件虽然存在，却不会链接进固件。',
            'sdkconfig 由 menuconfig 的 Kconfig 选项生成。团队协作时把关键默认值放进 sdkconfig.defaults，避免每个人本地配置不同；build/ 是构建产物，不要提交。用 idf.py size 和 idf.py size-components 可以检查 Flash 与 RAM 占用。',
            '日志使用 ESP_LOGI / ESP_LOGW / ESP_LOGE 并指定 TAG，默认输出到 UART 控制台。日志级别可在 menuconfig 中调整；调试时不要只依赖 printf，日志级别和 TAG 能让串口输出可过滤。',
          ],
          practice:
            '创建一个名为 blink 的组件，把一个函数放进组件并从 app_main 调用；然后故意把该源文件从 SRCS 移除，观察链接错误，再恢复配置并重新编译通过。',
          why: '理解构建边界后，你才能把驱动、业务逻辑和测试拆开复用，而不是把所有代码堆进 main.c。',
        },
      ],
    },
    {
      title: 'GPIO、总线与定时',
      summary:
        '掌握数字 IO、中断、UART/I2C/SPI 与 ADC/PWM 的 ESP-IDF 驱动方式，并能判断不同总线与时序的适用场景。',
      code: {
        language: 'c',
        label: '用 ESP-IDF 配置一个 GPIO 输出',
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
          title: 'GPIO 输入输出与中断',
          summary:
            '配置方向、上下拉和中断触发方式，用“短 ISR + 任务”处理按键等异步事件。',
          paragraphs: [
            '使用 gpio_config() 一次设置引脚方向、上下拉和中断类型。按键通常接成低电平有效并启用上拉，中断服务函数（ISR）只做最短的工作：记录状态、发任务通知或向队列写入一个小结构，把耗时逻辑交给任务。',
            '机械按键会抖动，不能假设每次电平变化都代表一次按下。软件消抖可以在第一次触发后等待 20–50 ms 再重新读取；硬件上可加 RC 滤波。驱动继电器、电机等大电流负载时使用三极管、MOS 管或专用驱动芯片，并确认 GPIO 的电流限制。',
            '经典 ESP32 的 GPIO 34–39 只能输入且没有内部上下拉，部分引脚还可能被 Flash/PSRAM 或启动配置占用。接线前对照原理图，避免把关键信号接到这些引脚上。',
          ],
          practice:
            '接一个按键和 LED：用中断唤醒任务，在任务中完成 30 ms 消抖并打印按下时间戳。验证长按不会产生一串重复事件，且松开后状态稳定。',
          why: 'GPIO 是固件和真实硬件的边界；不会把中断与消抖处理正确，后面的传感器和联网都会被偶发问题拖住。',
          resources: [
            {
              label: 'ESP-IDF — GPIO API',
              url: 'https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/gpio.html',
            },
          ],
        },
        {
          title: 'UART、I2C 与 SPI',
          summary:
            '按距离、速率和设备数量选择串行总线，理解 UART 点对点、I2C 低中速多设备与 SPI 高速同步通信的差异。',
          paragraphs: [
            'UART 是异步点对点通信，双方必须约定波特率、数据位、校验和停止位；它适合调试串口、GPS 模组和蜂窝模组，不适合多设备共享。I2C 用 SDA/SCL 两根线加设备地址，总线上必须有上拉电阻；地址错误或缺少上拉通常在扫描或读写时表现为 NACK 或超时。',
            'SPI 使用时钟、MISO、MOSI 和片选，速率高、全双工，但需要正确配置 CPOL/CPHA、时钟频率和片选管理。连接屏幕、Flash 或以太网控制器时要关注信号完整性和地线回路，长线或高速下尤其如此。',
            '在 ESP-IDF 中优先使用总线驱动或 master 驱动（如 i2c_master、spi_master），不要自己用 GPIO 翻转模拟高速总线。初始化时先扫描设备地址并读取器件 ID（WHO_AM_I），确认链路后再做业务读写。',
          ],
          practice:
            '同时接一个 I2C 传感器和一个 SPI 外设（或 SPI 回环）：扫描并读取 I2C 地址，读取 SPI 器件 ID 或固定测试字节，并把 NACK、超时或 MISO 一直为低分别对应到可能原因。',
          why: '大部分传感器、屏幕和通信模组都走这三种总线；能看懂时序和错误现象，才能判断问题在驱动、接线还是器件配置。',
        },
        {
          title: 'ADC、定时器与 PWM',
          summary:
            '用 ADC 读取模拟量、用 LEDC 产生 PWM、用定时器安排周期任务，并知道精度与实时性的边界。',
          paragraphs: [
            'ESP32 的 ADC 存在非线性、噪声和衰减档位限制。初始化时要根据输入范围设置衰减，并用 esp_adc_cal 或新版本的单次采样 API 做校准；如果项目要求高精度，应使用外部 ADC，而不是只依赖片上读数。',
            'LEDC 独立于 CPU 产生 PWM：配置定时器（频率与分辨率）和通道（占空比）即可调光、驱动蜂鸣器或做简单电机控制。需要更精确的电机控制或死区控制时，考虑 MCPWM 或专用驱动芯片。LEDC 的通道与引脚通过 gpio 复用连接。',
            'esp_timer 和高分辨率定时器适合毫秒到微秒级的回调，但回调里不能阻塞或调用耗时 API；重活交给任务。硬件定时器中断同样要遵循短 ISR 原则，不要在里面执行网络或 Flash 操作。',
          ],
          practice:
            '用 ADC 读一个电位器，把校准后的值映射到 LEDC 占空比并打印 5 个采样值；再配置一个 1 Hz 的 esp_timer 或硬件定时器翻转 GPIO，用肉眼或逻辑分析仪确认周期。',
          why: '模拟量采样和执行器控制让设备能感知环境并产生动作，是固件从“点亮 LED”走向真实功能的关键一步。',
        },
      ],
    },
    {
      title: 'FreeRTOS、联网与存储',
      summary:
        '用任务和队列组织多任务固件，接入 Wi-Fi 与 MQTT/HTTP，并用 NVS、文件系统和 OTA 持久化配置和升级。',
      concepts: [
        {
          title: '任务、队列与优先级',
          summary:
            '按职责拆分 FreeRTOS 任务，理解栈、优先级、队列和互斥锁的使用边界。',
          paragraphs: [
            '先设计少量职责明确的任务：传感器采样、业务控制、网络通信、日志。每个任务有栈大小和优先级；控制回路优先级高于日志，栈大小要在测试中通过高水位标记（uxTaskGetStackHighWaterMark）检查，而不是凭感觉填。',
            '任务之间用队列传固定大小的结构体或指向缓冲区的指针，并明确所有权。中断服务函数里不能调用阻塞 API 或做内存分配，应该使用任务通知或带零超时的队列发送，把处理交给任务。',
            '共享状态用互斥锁或临界区保护，锁的范围尽量短，绝不能在持锁时等待网络。需要周期执行的任务使用 vTaskDelayUntil 而不是 vTaskDelay，避免每次执行耗时波动导致周期漂移。',
          ],
          practice:
            '写两个任务：采样任务每 100 ms 读取一次传感器并把结构体放入队列；日志任务从队列取出数据、打印并翻转 LED。分别在两个不同优先级下运行，记录队列长度、栈高水位和周期抖动。',
          why: '可靠固件不是一个大循环，而是有明确职责和优先级的多任务系统；任务划分错了，后面网络和低功耗都会互相拖累。',
        },
        {
          title: 'Wi-Fi、MQTT 与 HTTP',
          summary:
            '以 STA 模式连接 Wi-Fi，处理断开与重连事件，并在 MQTT/HTTP 请求中设置超时、重试和唯一客户端标识。',
          paragraphs: [
            '初始化 NVS、esp_netif、默认事件循环和 Wi-Fi 驱动，然后创建 STA 接口，等待 IP_EVENT_STA_GOT_IP。断开事件要有限次退避重连，不要在事件回调里写死循环；用事件组或任务通知通知业务任务网络状态变化。',
            'MQTT 适合周期性遥测和命令下发：客户端 ID 必须唯一，处理断线与重连事件，缓冲区要能容纳最大 payload。HTTPS 请求使用 esp_http_client 并开启证书校验；不要把设备凭证和私钥硬编码在源码里。',
            '每个网络调用都要设置超时。一个阻塞的网络任务可能拖死整个固件；把联网任务优先级设得合理，并让它在等待响应时可以让出 CPU。Wi-Fi 密码优先存入 NVS，或使用配网流程写入。',
          ],
          practice:
            '把开发板连上 Wi-Fi，每 5 秒向一个公共 MQTT broker 发布包含 device_id、uptime 和传感器值的 JSON；同时在桌面 MQTT 客户端订阅验证。再拔掉路由器电源，记录重连日志和恢复时间。',
          why: '联网让设备可以远程观测和控制，但网络永远可能断开；不处理超时和重连，设备在现场就会看起来“死机”。',
        },
        {
          title: 'NVS、文件系统与 OTA',
          summary:
            '用 NVS 保存小量键值配置，用文件系统保存大文件，并在 OTA 中启用校验、回滚和固件版本管理。',
          paragraphs: [
            'NVS 是带磨损均衡的键值存储，适合保存校准参数、设备设置和凭据。写入后要检查返回码，首次启动时处理 ESP_ERR_NVS_NOT_FOUND；不要频繁写入同一键，避免不必要的 Flash 擦写。',
            '更大或结构化的数据（资源、日志、配置文件）放在独立分区的 FATFS/LittleFS 上。写入频率要低，断电可能损坏正在进行中的写操作；对关键配置可以采用“写临时键 → 校验 → 切换有效标志”的方式。',
            'OTA 把新应用镜像下载到未激活的 OTA 分区，校验后切换启动分区。启用 CONFIG_BOOTLOADER_APP_ROLLBACK_ENABLE，并在应用自检通过后调用 esp_ota_mark_app_valid_cancel_rollback；同时为 OTA 镜像留出足够分区大小。',
          ],
          practice:
            '在 NVS 中保存启动计数器并在每次启动时加 1；然后用 OTA 示例或 idf.py app-flash 升级到新版本，确认版本字符串改变。再故意上传一个校验失败或自检失败的镜像，验证能回滚到旧版本。',
          why: '配置持久化和现场升级是产品化的分水岭；没有可靠的 NVS 与 OTA 方案，设备出问题只能上门插线。',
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
      title: '调试、可靠性与量产',
      summary:
        '用日志、看门狗、功耗测量和基础测试把固件从“能跑”推进到“可诊断、可交付”。',
      concepts: [
        {
          title: '日志、断言与崩溃分析',
          summary:
            '合理使用日志级别、ESP_ERROR_CHECK、FreeRTOS 断言和 core dump/backtrace，定位现场崩溃。',
          paragraphs: [
            '日志设置合理级别（CONFIG_LOG_DEFAULT_LEVEL）并给每个模块一个 TAG。发生 panic 时，串口会打印任务、寄存器与 backtrace；保存与固件完全匹配的符号文件，用 addr2line 把地址还原到源码行。',
            'ESP_ERROR_CHECK 适合不可恢复的初始化失败；可恢复错误应记录并返回。configASSERT 用于检查不变量，正式发布注意是否保留。需要现场诊断时启用 core dump 到分区或 UART，保留崩溃现场。',
            '看门狗只在系统健康时喂。不要把喂狗放在定时器里无条件执行；确保空闲任务能运行，长任务会主动让出 CPU。任务看门狗可以帮你发现某个任务长期阻塞。',
          ],
          practice:
            '在测试固件中故意触发一次 panic，解码 backtrace 找到对应源码行并修复；然后让一个任务阻塞，配置任务看门狗，验证它触发复位并打印出错任务。',
          why: '现场问题无法靠调试器连接时，清晰的日志、符号和崩溃转储是唯一线索。',
        },
        {
          title: '功耗测量与低功耗模式',
          summary:
            '测量真实电流，区分 Wi-Fi 射频、CPU 和睡眠功耗，并选择浅睡眠或深睡眠完成电池供电方案。',
          paragraphs: [
            '用串接电流表或功耗分析仪测量真实电流，不要只看数据手册。Wi-Fi 发射和连接过程通常占平均功耗的大头，先缩短唤醒时间、降低上报频率，再优化 MCU 睡眠。',
            '浅睡眠保留 RAM，可快速恢复；深睡眠除 RTC 内存外会丢失 RAM，从启动流程重新开始。用 esp_sleep_enable_timer_wakeup 或 ext0/ext1 引脚唤醒；进入睡眠前关闭不用的外设和电源域。',
            '电池设备的典型周期是：定时唤醒 → 采样 → 连接并上报 → 断开 → 睡眠。用实测电流 × 每阶段时间估算电池寿命，并用万用表/功耗仪验证。',
          ],
          practice:
            '用 USB 电流表或 INA219 测量三种状态的平均电流：Wi-Fi 关闭、已连接空闲、持续发送；再使用定时器唤醒进入深睡眠，比较 10 分钟平均电流并写出优化前后的电池寿命估算。',
          why: '电池产品里，功能正确只是第一步；不会测量功耗，就无法控制续航，也无法判断睡眠模式是否真正生效。',
        },
        {
          title: '测试、自检与量产准备',
          summary:
            '把硬件访问封装成可测试接口，加入自检和诊断命令，并规划版本号、测试模式与出厂流程。',
          paragraphs: [
            '把硬件访问放在薄驱动层后面，业务逻辑通过接口调用；这样可以在主机上用 mock 做单元测试，再用 Unity 在目标板上跑集成测试。CI 里至少保留编译、静态检查和一组可在主机执行的测试。',
            '加入自检命令（检查 Flash、传感器、按键、无线共存与版本信息），返回明确错误码；量产时可以暴露串口测试模式或工厂测试固件，记录 SN、MAC、固件版本和测试结果。',
            '固定工具链版本，给每版固件打版本号并把 git commit 编译进二进制；提前设计 OTA 回滚、恢复出厂设置和设备身份/证书注入流程，避免量产后才发现无法区分版本。',
          ],
          practice:
            '给诊断控制台增加 version 与 selftest 命令：输出固件版本、git SHA、堆内存使用和一个传感器读数；写出每个检查项的通过标准，并记录一次失败注入的结果。',
          why: '可测试、可诊断、可追溯的固件才能进入量产；否则每次现场问题都只能靠猜测。',
        },
      ],
    },
  ],
  quiz: [
    {
      question: '经典 ESP32 上，哪组 GPIO 只能输入且没有内部上下拉？',
      options: ['GPIO 0–3', 'GPIO 6–11', 'GPIO 34–39', 'GPIO 25–27'],
      answer: 2,
      explanation:
        '经典 ESP32 的 GPIO 34–39 是仅输入引脚，也没有内部上下拉；GPIO 6–11 通常连接 SPI Flash，不能当普通 IO 使用。',
    },
    {
      question: '执行 idf.py set-target esp32s3 之后，下一步配置项目选项应使用哪条命令？',
      options: ['idf.py build', 'idf.py menuconfig', 'idf.py flash', 'idf.py monitor'],
      answer: 1,
      explanation:
        'set-target 选择芯片并生成目标相关的 sdkconfig；menuconfig 用来修改 Kconfig 选项。build、flash、monitor 分别负责编译、烧写和串口查看。',
    },
    {
      question: '为什么 GPIO 中断服务函数里不应执行耗时操作？',
      options: [
        '因为中断里不能访问任何全局变量',
        '因为 ISR 必须短小且不能阻塞，耗时工作应通过任务通知或队列交给任务',
        '因为 ISR 只能在双核的另一个核心运行',
        '因为 ESP-IDF 禁止在中断里读写 GPIO',
      ],
      answer: 1,
      explanation:
        'ISR 会打断正常任务，执行太久会增加中断延迟并影响系统实时性；把耗时处理放到任务中，用任务通知或队列衔接才是正确做法。',
    },
    {
      question: '需要保存校准参数这类小量键值配置，ESP32 上首选哪种存储？',
      options: ['FATFS 文件系统', 'NVS', '直接硬编码在源码里', '仅放在 RTC 内存'],
      answer: 1,
      explanation:
        'NVS 面向小量键值数据，带磨损均衡，适合保存校准参数和设置；FATFS 更适合较大的文件数据，硬编码无法在现场更新，RTC 内存掉电会丢失。',
    },
    {
      question: 'OTA 升级中，怎样降低新固件启动失败导致设备变砖的风险？',
      options: [
        '关闭镜像校验以加快启动',
        '启用 app rollback，并在新固件自检通过后标记为有效',
        '每次启动都重新升级一次',
        '把 OTA 分区设为只读',
      ],
      answer: 1,
      explanation:
        '启用 CONFIG_BOOTLOADER_APP_ROLLBACK_ENABLE，并在自检成功后调用 esp_ota_mark_app_valid_cancel_rollback；这样新固件若未通过验证，引导器可以回滚到旧版本。',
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

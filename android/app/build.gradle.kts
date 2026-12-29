import java.util.Properties

plugins {
    id("com.android.application")
}

/** Tên miền ứng dụng mở. Đổi tên miền thì sửa ở đây rồi build lại. */
val host = "violin.vigebit.app"

/** Khóa ký nằm ngoài kho mã: `violit.signing` trong local.properties trỏ tới tệp chứa đường dẫn khóa và mật khẩu. */
fun props(file: File) = Properties().apply { if (file.isFile) file.inputStream().use { load(it) } }
val signing = props(rootProject.file("local.properties")).getProperty("violit.signing")?.let { props(File(it)) }

android {
    namespace = "app.vigebit.violin"
    compileSdk = 36

    defaultConfig {
        applicationId = "app.vigebit.violin"
        minSdk = 26
        targetSdk = 36
        versionCode = 1 // tăng thêm 1 mỗi lần phát hành
        versionName = "1.0.0"
        manifestPlaceholders["host"] = host
        resValue("string", "host_url", "https://$host")
        resValue("string", "start_url", "https://$host/dashboard")
        resValue(
            "string",
            "asset_statements",
            """[{\"relation\":[\"delegate_permission/common.handle_all_urls\"],\"target\":{\"namespace\":\"web\",\"site\":\"https://$host\"}}]""",
        )
    }

    buildFeatures { resValues = true }

    signingConfigs {
        if (signing != null) {
            create("release") {
                storeFile = file(signing.getProperty("storeFile"))
                storePassword = signing.getProperty("storePassword")
                keyAlias = signing.getProperty("keyAlias")
                keyPassword = signing.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            signingConfig = signingConfigs.findByName("release")
        }
    }

    lint { warningsAsErrors = false }
}

dependencies {
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.8.0")
}

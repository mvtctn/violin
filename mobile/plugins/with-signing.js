const { withAppBuildGradle } = require("expo/config-plugins");

/** Ký bản phát hành bằng khóa ngoài kho mã. VIOLIT_SIGNING trỏ tới keystore.properties; không có thì ký bằng khóa debug. */
module.exports = (config) =>
  withAppBuildGradle(config, (c) => {
    let s = c.modResults.contents;
    if (s.includes("VIOLIT_SIGNING")) return c;
    s = s.replace(
      /signingConfigs \{/,
      `signingConfigs {
        def violit = System.getenv("VIOLIT_SIGNING")
        if (violit) {
            def p = new Properties()
            file(violit).withInputStream { p.load(it) }
            release {
                storeFile file(p.getProperty("storeFile"))
                storePassword p.getProperty("storePassword")
                keyAlias p.getProperty("keyAlias")
                keyPassword p.getProperty("keyPassword")
            }
        }`,
    );
    const i = s.indexOf("release {", s.indexOf("buildTypes {"));
    s = s.slice(0, i) + s.slice(i).replace("signingConfig signingConfigs.debug", `signingConfig System.getenv("VIOLIT_SIGNING") ? signingConfigs.release : signingConfigs.debug`);
    c.modResults.contents = s;
    return c;
  });

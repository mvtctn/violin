const { withSettingsGradle } = require("expo/config-plugins");
/** Windows giới hạn đường dẫn 260 ký tự: đặt nơi biên dịch C++ ở thư mục ngắn khi có biến VIOLIT_CXX. */
module.exports = (config) =>
  withSettingsGradle(config, (c) => {
    if (!c.modResults.contents.includes("VIOLIT_CXX"))
      c.modResults.contents += `
gradle.beforeProject { p ->
  def dir = System.getenv("VIOLIT_CXX")
  if (dir) ["com.android.library", "com.android.application"].each { id ->
    p.plugins.withId(id) { p.android.externalNativeBuild.cmake.buildStagingDirectory = new File(dir, Integer.toHexString(p.name.hashCode())) }
  }
}
`;
    return c;
  });

"""Sửa bản chép tạm của vài thư viện để tên tệp .o ngắn lại: mỗi tệp C++ nằm sâu được gọi qua một tệp bọc ngay trong thư mục dựng."""
import os, re, sys

for lib in ["react-native-gesture-handler/android", "react-native-reanimated/Common/NativeView", *(f"react-native-{n}/android/src/main/jni" for n in ("screens", "svg", "safe-area-context"))]:
    p = os.path.join(sys.argv[1], lib, "CMakeLists.txt")
    s = open(p, encoding="utf8").read()
    s = re.sub(r"# VIOLIT_SHORT.*?# /VIOLIT_SHORT\n", "", s, flags=re.S)
    names = re.findall(r"file\(\s*GLOB(?:_RECURSE)?\s+(\w+)", s)
    at = s.index("add_library(")
    wrap = f"""# VIOLIT_SHORT
foreach(_v {" ".join(names)})
  set(_short)
  foreach(_f ${{${{_v}}}})
    get_filename_component(_f "${{_f}}" ABSOLUTE)
    get_filename_component(_n "${{_f}}" NAME)
    file(CONFIGURE OUTPUT "${{CMAKE_CURRENT_BINARY_DIR}}/w/${{_v}}/${{_n}}" CONTENT "#include \\"${{_f}}\\"\\n" @ONLY)
    list(APPEND _short "${{CMAKE_CURRENT_BINARY_DIR}}/w/${{_v}}/${{_n}}")
  endforeach()
  set(${{_v}} ${{_short}})
endforeach()
# /VIOLIT_SHORT
"""
    new = s[:at] + wrap + s[at:]
    if new != open(p, encoding="utf8").read():
        open(p, "w", encoding="utf8", newline="\n").write(new)

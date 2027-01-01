@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在启动 AI大模型实时雷达（已开启局域网与手机浏览器访问）...
echo 本机访问地址：http://127.0.0.1:8765
echo 手机与同 Wi-Fi 其他设备可点击网页右上角「手机访问」查看局域网链接。
echo 关闭此窗口即可停止后台服务。
start "" http://127.0.0.1:8765
python server.py --host 0.0.0.0 --port 8765
pause

# Tạo ma trận mã QR cho thẻ kết:  python3 taoqr.py [địa_chỉ_web]  →  qrdata.js
# Cần thư viện segno (pip install segno). Phiên bản 5 (37×37), mức sửa lỗi H (~30 %)
# để vẫn quét được khi giữa mã có biểu tượng quỹ đạo.
import sys, json, segno

URL = sys.argv[1] if len(sys.argv) > 1 else 'https://nguyenhuunhan2009.github.io/Toanhoc/'
q = segno.make_qr(URL, error='h', version=5, boost_error=False)
rows = [''.join('1' if v else '0' for v in r) for r in q.matrix]
with open('qrdata.js', 'w', encoding='utf-8') as f:
    f.write('window.QRDATA = ' + json.dumps({'url': URL, 'n': len(rows), 'rows': rows}) + ';\n')
print('qrdata.js:', URL, '· %d×%d · mặt nạ %s' % (len(rows), len(rows), q.mask))

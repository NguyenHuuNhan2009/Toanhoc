// Bản chuyển thể cho Kho đề ThiThử. Xem nguồn và các hiệu đính bên dưới.
window.VSAT_01 = {
  "id": "vsat-lh01",
  "subject": "Toán",
  "duration": 90,
  "title": "Đề luyện V-SAT môn Toán – Đề 01 · Lê Hoàng",
  "source": "LE HOANG EDUCATION · ThS. Phạm Hoàng Điệp · Mã đề 1",
  "keyNote": "Đã đối chiếu với bảng đáp án cuối tài liệu. Một số đáp án được tính lại và có giải thích sau khi nộp bài.",
  "edits": [
    "Câu 1d và 5a được chấm theo phép tính từ dữ kiện của đề.",
    "Câu 9 bổ sung giả thiết về hai nhóm xét tuyển và nhóm học sinh còn lại. Câu 15 nêu rõ cách nội suy theo bảng.",
    "Câu 16 xác định rõ điểm cần tìm trong bảng có nhiều cực trị. Câu 17 và 19 sửa các lựa chọn còn thiếu hoặc sai tọa độ.",
    "Câu 20 hiểu cụm từ in nhầm là “giá trị nguyên”, bổ sung phương án còn thiếu và cho phép dùng lại lựa chọn.",
    "Câu 23 làm rõ tỉ lệ tham gia theo giới tính và quy tắc làm tròn. Câu 24 dùng mô hình giá liên tục theo đáp án của tài liệu."
  ],
  "questions": [
    {
      "type": "tf",
      "prompt": "Xét tính đúng, sai của các mệnh đề sau với $n=1,2,3,\\ldots$",
      "items": [
        "Dãy số $u_n=\\dfrac{n+3}{n+1}$ giảm.",
        "Dãy số $u_n=\\cos n$ giảm.",
        "Dãy số $u_n=\\dfrac{3^n}{n}$ tăng.",
        "Dãy số $u_n=25-10n-n^2$ không tăng cũng không giảm."
      ],
      "answer": [
        true,
        false,
        true,
        false
      ],
      "explanation": "a) $u_n=1+2/(n+1)$ giảm khi $n$ tăng.\nb) $\\cos 4>\\cos 3$ nên đây không phải dãy giảm.\nc) $u_{n+1}/u_n=3n/(n+1)>1$ và các số hạng đều dương.\nd) $u_{n+1}-u_n=-2n-11<0$. Dãy giảm, nên ý d sai dù bảng đáp án của tài liệu ghi đúng."
    },
    {
      "type": "tf",
      "figure": "lh1q2",
      "imageAlt": "Đồ thị có hai tiệm cận x = 1 và y = −1, cắt trục hoành tại 2 và trục tung tại −2.",
      "prompt": "Cho hàm số $y=f(x)=\\dfrac{ax+b}{cx-1}$ có đồ thị như hình vẽ.",
      "items": [
        "$b=-2$.",
        "$a+b+c=2$.",
        "Phương trình $f(x)=1$ có duy nhất một nghiệm.",
        "Đồ thị nhận điểm $I(1;-1)$ làm tâm đối xứng."
      ],
      "answer": [
        false,
        true,
        true,
        true
      ],
      "explanation": "Vì $f(0)=-2$ nên $b=2$. Tiệm cận đứng $x=1$ cho $c=1$, tiệm cận ngang $y=-1$ cho $a=-1$. Do đó $a+b+c=2$. Phương trình $(-x+2)/(x-1)=1$ có nghiệm duy nhất $x=3/2$. Hai tiệm cận cắt nhau tại tâm đối xứng $I(1;-1)$."
    },
    {
      "type": "tf",
      "prompt": "Trong không gian $Oxyz$, cho tam giác $ABC$ với $A(1;0;3)$, $B(0;1;-1)$ và $C(3;-2;5)$. Gọi $I$ là trung điểm của $AC$.",
      "items": [
        "$\\overrightarrow{BI}=(2;-2;3)$ là một vectơ chỉ phương của đường thẳng $BI$.",
        "Đường thẳng $BC$ có một vectơ chỉ phương là $\\vec a=(1;-1;2)$.",
        "Góc giữa hai đường thẳng $AB$ và $AC$ bằng góc $A$ của tam giác $ABC$.",
        "Chân đường cao kẻ từ $A$ là $H\\left(\\dfrac53;-\\dfrac23;\\dfrac73\\right)$."
      ],
      "answer": [
        false,
        true,
        false,
        true
      ],
      "explanation": "a) $I(2;-1;4)$ nên $\\overrightarrow{BI}=(2;-2;5)$.\nb) $\\overrightarrow{BC}=3(1;-1;2)$.\nc) $\\overrightarrow{AB}\\cdot\\overrightarrow{AC}=-12<0$ nên góc $A$ tù, còn góc giữa hai đường thẳng không vượt quá $90^\\circ$.\nd) Đặt $H=B+t\\vec a$. Điều kiện $\\overrightarrow{AH}\\cdot\\vec a=0$ cho $6t=10$, suy ra tọa độ như đã nêu."
    },
    {
      "type": "tf",
      "prompt": "Một hộp có 40 thẻ đánh số từ 1 đến 40. Rút ngẫu nhiên đồng thời 3 thẻ từ hộp.",
      "items": [
        "Số phần tử của không gian mẫu là $9\\,880$.",
        "Xác suất cả ba thẻ đều ghi số lẻ bằng $\\dfrac3{26}$.",
        "Xác suất có ít nhất một thẻ ghi số chẵn bằng $\\dfrac5{13}$.",
        "Xác suất tổng ba số trên các thẻ chia hết cho 3 bằng $\\dfrac{127}{380}$."
      ],
      "answer": [
        true,
        true,
        false,
        true
      ],
      "explanation": "a) Có $\\binom{40}{3}=9880$ cách rút.\nb) Có 20 số lẻ nên xác suất là $\\binom{20}{3}/9880=3/26$.\nc) Dùng biến cố đối của ý b, xác suất có ít nhất một thẻ chẵn là $1-3/26=23/26$.\nd) Ba lớp dư 0, 1, 2 có lần lượt 13, 14, 13 thẻ. Chọn ba thẻ cùng lớp dư hoặc mỗi lớp một thẻ, có $2\\binom{13}{3}+\\binom{14}{3}+13^2\\cdot14=3302$ cách. Chia cho 9880 được $127/380$."
    },
    {
      "type": "tf",
      "prompt": "Cho $f'(x)=2x^2-x-3$ với mọi $x\\in\\mathbb R$. Biết $F$ là một nguyên hàm của $f$ và tiếp tuyến của đồ thị $F$ tại $M(0;2)$ có hệ số góc bằng 0.",
      "items": [
        "$f'(-1)=0$.",
        "$f(x)=\\dfrac23x^3-\\dfrac{x^2}2-3x$.",
        "$f(2)=-\\dfrac73$.",
        "$F(1)=\\dfrac12$."
      ],
      "answer": [
        true,
        true,
        false,
        true
      ],
      "explanation": "a) Thay $x=-1$ được $2+1-3=0$. Ý này đúng, khác với bảng đáp án in sẵn.\nb) Từ $f(0)=F'(0)=0$ suy ra hằng số tích phân khi tìm $f$ bằng 0.\nc) $f(2)=16/3-2-6=-8/3$.\nd) $F(x)=x^4/6-x^3/6-3x^2/2+2$ vì $F(0)=2$. Do đó $F(1)=1/2$."
    },
    {
      "type": "tf",
      "prompt": "Trong không gian $Oxyz$, cho mặt cầu $(S)\\colon (x-2)^2+(y+6)^2+z^2=50$ có tâm $I$ và điểm $K(1;-3;0)$.",
      "items": [
        "Mặt cầu có bán kính $R=5\\sqrt2$.",
        "Điểm $K$ thuộc mặt cầu $(S)$.",
        "Khoảng cách từ tâm $I$ đến $K$ bằng $10$.",
        "Với $M\\in(S)$ sao cho $\\widehat{KMI}$ lớn nhất, ta có $MK=2\\sqrt{10}$."
      ],
      "answer": [
        true,
        false,
        false,
        true
      ],
      "explanation": "Tâm $I(2;-6;0)$, bán kính $R=\\sqrt{50}=5\\sqrt2$. Vì $IK=\\sqrt{10}<R$, $K$ ở trong mặt cầu. Theo định lí sin, $\\sin\\widehat{KMI}=(IK/IM)\\sin\\widehat{IKM}$. Góc tại $M$ luôn nhọn hoặc bằng 0 nên đạt cực đại khi $IK\\perp KM$. Khi đó $MK=\\sqrt{50-10}=2\\sqrt{10}$."
    },
    {
      "type": "tf",
      "prompt": "Theo mô hình của bài toán, nếu tỉ lệ lạm phát trung bình là $r\\%$ mỗi năm thì sau $n$ năm, số tiền $P$ ban đầu còn sức mua tương đương $A=P\\left(1-\\dfrac{r}{100}\\right)^n$.",
      "items": [
        "Với lạm phát 7% một năm, sức mua của 100 triệu đồng sau một năm còn 95 triệu đồng.",
        "Với lạm phát 7% một năm, sức mua của 100 triệu đồng sau hai năm còn 86 490 000 đồng.",
        "Nếu sức mua của 100 triệu đồng sau ba năm còn 80 triệu đồng thì tỉ lệ lạm phát trung bình là 9,17% mỗi năm, làm tròn đến hàng phần trăm.",
        "Với lạm phát 6% một năm, sau 15 năm sức mua của số tiền ban đầu chỉ còn đúng một nửa."
      ],
      "answer": [
        false,
        true,
        false,
        false
      ],
      "explanation": "a, b) Sau một năm và hai năm, sức mua tính bằng triệu đồng lần lượt là $100\\cdot0{,}93=93$ và $100\\cdot0{,}93^2=86{,}49$.\nc) $r=100(1-\\sqrt[3]{0{,}8})\\approx7{,}17$.\nd) $0{,}94^{15}\\approx0{,}3953$, tức chỉ còn khoảng 39,53%."
    },
    {
      "type": "tf",
      "figure": "lh1q8",
      "imageAlt": "Hình chóp S.ABC với SA vuông góc mặt đáy, AB và BC vuông góc tại B.",
      "prompt": "Cho hình chóp $S.ABC$ có đáy là tam giác vuông cân tại $B$, $AB=a$, $SA\\perp(ABC)$. Góc giữa $SB$ và mặt đáy bằng $60^\\circ$.",
      "items": [
        "Khoảng cách từ $S$ đến $(ABC)$ bằng $a\\sqrt3$.",
        "Góc giữa $SC$ và $(SAB)$ bằng $\\widehat{ASC}$.",
        "Khoảng cách từ $C$ đến $(SAB)$ bằng $a\\sqrt2$.",
        "Khoảng cách từ $A$ đến $(SBC)$ bằng $\\dfrac{a\\sqrt3}{4}$."
      ],
      "answer": [
        true,
        false,
        false,
        false
      ],
      "explanation": "a) $SA=AB\\tan60^\\circ=a\\sqrt3$ và $SB=2a$.\nb, c) $BC$ vuông góc với $AB$ và $SA$ nên $BC\\perp(SAB)$. Hình chiếu của $SC$ là $SB$, góc cần tìm là $\\widehat{BSC}$ và khoảng cách từ $C$ tới $(SAB)$ bằng $CB=a$.\nd) Đường cao từ $A$ xuống $SB$ cũng vuông góc với $(SBC)$, có độ dài $SA\\cdot AB/SB=a\\sqrt3/2$."
    },
    {
      "type": "tf",
      "prompt": "Một lớp có 40% học sinh xét tuyển đại học theo khối A00 và 30% theo khối A01. Hai nhóm không trùng nhau. Tỉ lệ giỏi Toán trong mỗi nhóm lần lượt là 50% và 40%. Giả sử những học sinh còn lại đều không giỏi Toán. Chọn ngẫu nhiên một học sinh của lớp.",
      "items": [
        "Xác suất học sinh đó giỏi Toán là $0{,}32$.",
        "Biết học sinh đó giỏi Toán, xác suất bạn ấy xét tuyển khối A00 là $0{,}625$.",
        "Biết học sinh đó giỏi Toán, xác suất bạn ấy xét tuyển khối A01 là $0{,}12$.",
        "Biết học sinh đó không giỏi Toán, xác suất bạn ấy xét tuyển khối A01 là $0{,}375$."
      ],
      "answer": [
        true,
        true,
        false,
        false
      ],
      "explanation": "Tỉ lệ học sinh giỏi Toán thuộc từng nhóm trong cả lớp là $0{,}4\\cdot0{,}5=0{,}20$ và $0{,}3\\cdot0{,}4=0{,}12$. Tổng là $0{,}32$. Trong số học sinh giỏi Toán, A00 chiếm $0{,}20/0{,}32=0{,}625$ và A01 chiếm $0{,}12/0{,}32=0{,}375$. Trong số học sinh không giỏi Toán, A01 chiếm $0{,}18/0{,}68\\approx0{,}265$."
    },
    {
      "type": "choice",
      "prompt": "Giá trị của $\\displaystyle\\int_0^{\\pi/3}\\left(2\\sin x+\\frac{1}{\\cos^2x}\\right)\\,dx$ bằng bao nhiêu?",
      "options": [
        "$2\\sqrt3-1$",
        "$2\\sqrt3$",
        "$2+\\sqrt3$",
        "$1+\\sqrt3$"
      ],
      "answer": "D",
      "explanation": "Một nguyên hàm là $-2\\cos x+\\tan x$. Thay hai cận được $-1+\\sqrt3-(-2)=1+\\sqrt3$."
    },
    {
      "type": "choice",
      "prompt": "Một ô tô đang chạy thì người lái đạp phanh. Từ lúc đó, vận tốc của xe là $v(t)=-10t+20$ (m/s), với $t$ tính bằng giây kể từ khi bắt đầu đạp phanh. Xe còn đi được bao nhiêu mét trước khi dừng hẳn?",
      "options": [
        "20 m",
        "25 m",
        "60 m",
        "15 m"
      ],
      "answer": "A",
      "explanation": "Xe dừng khi $-10t+20=0$, tức $t=2$. Quãng đường còn đi được là $\\int_0^2(20-10t)\\,dt=20$ m."
    },
    {
      "type": "choice",
      "prompt": "Một ô tô bắt đầu chuyển động với vận tốc $v(t)=7t$ (m/s). Sau 5 giây, người lái phát hiện chướng ngại vật và phanh gấp. Xe chuyển động chậm dần đều với gia tốc $-35$ m/s². Tính tổng quãng đường xe đi từ lúc chuyển bánh đến khi dừng hẳn.",
      "options": [
        "87,5 m",
        "96,5 m",
        "102,5 m",
        "105 m"
      ],
      "answer": "D",
      "explanation": "Trong 5 giây đầu, xe đi được $7\\cdot5^2/2=87{,}5$ m và đạt vận tốc 35 m/s. Xe phanh trong 1 giây với tốc độ trung bình 17,5 m/s. Tổng quãng đường là $87{,}5+17{,}5=105$ m."
    },
    {
      "type": "choice",
      "prompt": "Châu gieo 5 hạt đậu trong 5 chậu riêng biệt với cùng lượng nước và ánh sáng. Sau hai tuần, chiều cao từ rễ đến ngọn của 5 cây lần lượt là 112, 102, 106, 94 và 101 mm. Tính độ lệch chuẩn của mẫu số liệu, làm tròn đến hàng phần trăm.",
      "options": [
        "$5{,}93$",
        "$35{,}2$",
        "$5{,}73$",
        "$4{,}93$"
      ],
      "answer": "A",
      "explanation": "Trung bình là $103$. Phương sai bằng $(9^2+1^2+3^2+9^2+2^2)/5=35{,}2$. Độ lệch chuẩn là $\\sqrt{35{,}2}\\approx5{,}93$ mm."
    },
    {
      "type": "choice",
      "table": [
        [
          "Nhóm",
          "Tần số"
        ],
        [
          "$[1{,}5;2{,}5)$",
          "2"
        ],
        [
          "$[2{,}5;3{,}5)$",
          "3"
        ],
        [
          "$[3{,}5;4{,}5)$",
          "7"
        ],
        [
          "$[4{,}5;5{,}5)$",
          "2"
        ],
        [
          "$[5{,}5;6{,}5)$",
          "1"
        ]
      ],
      "prompt": "Tính phương sai của mẫu số liệu ghép nhóm trong bảng.",
      "options": [
        "$s^2=\\dfrac{82}{77}$",
        "$s^2=\\dfrac{82}{75}$",
        "$s^2=\\dfrac{83}{75}$",
        "$s^2=\\dfrac{83}{77}$"
      ],
      "answer": "B",
      "explanation": "Giá trị đại diện của các nhóm là $2,3,4,5,6$. Có 15 số liệu, tổng có trọng số là 57 và tổng bình phương có trọng số là 233. Vậy $s^2=233/15-(57/15)^2=82/75$."
    },
    {
      "type": "choice",
      "table": [
        [
          "Chiều cao (cm)",
          "Tần số",
          "Tần suất (%)"
        ],
        [
          "$[141;146]$",
          "6",
          "15"
        ],
        [
          "$[147;152]$",
          "4",
          "10"
        ],
        [
          "$[153;158]$",
          "2",
          "5"
        ],
        [
          "$[159;164]$",
          "6",
          "15"
        ],
        [
          "$[165;170]$",
          "10",
          "25"
        ],
        [
          "$[171;176]$",
          "12",
          "30"
        ]
      ],
      "prompt": "Bảng cho biết chiều cao của 40 học sinh lớp 10A1. Tính số trung bình và trung vị của mẫu ghép nhóm. Khi nội suy trung vị, dùng hai đầu mút ghi trong bảng.",
      "options": [
        "$\\bar x=166$, $M_e=162$",
        "$\\bar x=162{,}4$, $M_e=166$",
        "$\\bar x=168$, $M_e=166$",
        "$\\bar x=148$, $M_e=166$"
      ],
      "answer": "B",
      "explanation": "Lấy trung điểm từng nhóm nhân với tần số rồi chia tổng cho 40 được $\\bar x=162{,}4$. Tần số tích lũy trước nhóm $[165;170]$ là 18. Theo quy ước đã nêu, $M_e=165+(20-18)\\cdot5/10=166$."
    },
    {
      "type": "match",
      "figure": "lh1q16",
      "imageAlt": "Khi x lần lượt là −∞, −2, −1, 2, 3, 4 và +∞, f lần lượt là −∞, 6, 0, 10, −26, 19 và −∞. Dấu đạo hàm đan xen, bắt đầu bằng dấu cộng.",
      "prompt": "Cho hàm số $y=f(x)$ có bảng biến thiên như hình. Ghép mỗi đại lượng với giá trị tương ứng.",
      "items": [
        "Hoành độ điểm cực đại ngoài cùng bên trái",
        "Hoành độ điểm cực tiểu ngoài cùng bên phải",
        "Giá trị cực đại tại điểm cực đại ngoài cùng bên trái",
        "Giá trị cực tiểu tại điểm cực tiểu ngoài cùng bên phải"
      ],
      "options": [
        "$-2$",
        "$0$",
        "$-26$",
        "$6$",
        "$3$",
        "$20$"
      ],
      "answer": [
        "A",
        "E",
        "D",
        "C"
      ],
      "explanation": "Đạo hàm đổi dấu từ dương sang âm tại $-2,2,4$. Điểm đầu tiên có $f(-2)=6$. Đạo hàm đổi dấu từ âm sang dương tại $-1,3$. Điểm sau cùng có $f(3)=-26$."
    },
    {
      "type": "match",
      "prompt": "Cho hình chóp $S.ABCD$ có đáy là hình chữ nhật, $AB=a$, $AD=a\\sqrt3$, $SA\\perp(ABCD)$ và $SA=2a\\sqrt3$. Ghép mỗi biểu thức với giá trị thích hợp.",
      "items": [
        "Tang của góc giữa $CD$ và $SB$",
        "Tang của góc giữa $SC$ và $(ABCD)$",
        "Tang của góc nhị diện $[S,CD,A]$",
        "Tang của góc nhị diện $[C,SA,D]$"
      ],
      "options": [
        "$\\dfrac{\\sqrt{13}}{2}$",
        "$2\\sqrt3$",
        "$1$",
        "$\\dfrac1{\\sqrt3}$",
        "$2$",
        "$\\sqrt3$"
      ],
      "answer": [
        "B",
        "F",
        "E",
        "D"
      ],
      "explanation": "1) $CD\\parallel AB$ nên tang cần tìm bằng $SA/AB=2\\sqrt3$.\n2) $AC=2a$ là độ dài hình chiếu của $SC$, nên tang bằng $SA/AC=\\sqrt3$.\n3) Thiết diện vuông góc với $CD$ qua $D$ cho góc $SDA$, có tang $SA/AD=2$.\n4) Mặt đáy vuông góc với $SA$ nên góc phẳng là $CAD$, có tang $CD/AD=1/\\sqrt3$. Bản in thiếu giá trị này ở cột II."
    },
    {
      "type": "match",
      "context": "Trong không gian $Oxyz$, cho $M(0;0;4)$ và hai đường thẳng $d_1\\colon\\begin{cases}x=2-t\\\\y=3\\\\z=-1+t\\end{cases}$, $d_2\\colon\\begin{cases}x=3+t'\\\\y=2-t'\\\\z=-1\\end{cases}$ cắt nhau tại $A$.",
      "prompt": "Đường thẳng $d_3$ qua $M$, cắt $d_1,d_2$ lần lượt tại $B,C$ sao cho tam giác $ABC$ đều. Ghép các dữ kiện với bộ tọa độ thích hợp.",
      "items": [
        "Tọa độ $A$",
        "Một vectơ chỉ phương của $d_3$",
        "Tọa độ $B$",
        "Tọa độ $C$"
      ],
      "options": [
        "$(2;3;-1)$",
        "$(0;1;-1)$",
        "$(0;5;-1)$",
        "$(2;-1;1)$",
        "$(0;3;1)$",
        "$(4;3;-3)$"
      ],
      "answer": [
        "A",
        "B",
        "E",
        "C"
      ],
      "explanation": "Ta có $A(2;3;-1)$. Hai vectơ $(-1;0;1)$ và $(-1;1;0)$ có cùng độ dài và tạo góc $60^\\circ$. Vì $AB=AC$ và góc $A$ bằng $60^\\circ$, hiệu hai vectơ là một vectơ chỉ phương của $BC$, có thể chọn $(0;1;-1)$. Đường thẳng qua $M$ có dạng $(0;s;4-s)$. Lần lượt đặt $y=3$ và $z=-1$ được $B(0;3;1)$ và $C(0;5;-1)$."
    },
    {
      "type": "match",
      "prompt": "Cho tứ diện $ABCD$ với $A(1;0;0)$, $B(0;2;0)$, $C(0;0;3)$, $D(2;1;1)$. Ghép mỗi điểm với tọa độ tương ứng. Riêng tâm mặt cầu nội tiếp, làm tròn từng tọa độ đến hàng phần nghìn.",
      "items": [
        "Trọng tâm tứ diện",
        "Hình chiếu vuông góc của $D$ lên $(ABC)$",
        "Điểm đối xứng của $D$ qua $(ABC)$",
        "Tâm mặt cầu nội tiếp tứ diện"
      ],
      "options": [
        "$\\left(\\frac{32}{49};\\frac{16}{49};\\frac{27}{49}\\right)$",
        "$\\left(\\frac34;\\frac34;1\\right)$",
        "$\\left(-\\frac{34}{49};-\\frac{17}{49};\\frac5{49}\\right)$",
        "$(1;1;1)$",
        "$\\left(\\frac23;\\frac13;2\\right)$",
        "$(0{,}920;0{,}744;0{,}788)$"
      ],
      "answer": [
        "B",
        "A",
        "C",
        "F"
      ],
      "explanation": "1) Lấy trung bình cộng tọa độ của bốn đỉnh được $G(3/4;3/4;1)$.\n2) Mặt phẳng $(ABC)$ có phương trình $6x+3y+2z=6$. Hình chiếu là $H=D-\\frac{11}{49}(6;3;2)$.\n3) Điểm đối xứng là $2H-D=(-34/49;-17/49;5/49)$.\n4) Chia khối chóp thành bốn tứ diện có chung chiều cao là bán kính nội tiếp. Tọa độ tâm là trung bình có trọng số của bốn đỉnh, với trọng số bằng diện tích mặt đối diện. Tích có hướng cho tỉ lệ các trọng số là $\\sqrt{53}:\\sqrt{26}:\\sqrt{14}:7$. Thay số được $(0{,}920;0{,}744;0{,}788)$."
    },
    {
      "type": "match",
      "figure": "lh1q20",
      "imageAlt": "Đồ thị y = f′(x) là một parabol hướng lên, có đỉnh (2, −1) và đi qua (0, 1).",
      "prompt": "Cho $f'(x)$ là tam thức bậc hai có đồ thị như hình. Đặt $g(x)=f(-x^2+4x-m)$. Ghép từng yêu cầu với kết quả đúng. Một phương án có thể được dùng nhiều lần.",
      "items": [
        "Số điểm cực trị của $g$ khi $m=1$",
        "Số giá trị nguyên của $m$ để $g$ có đúng 3 điểm cực trị",
        "Số giá trị nguyên của $m$ để $g$ có đúng 5 điểm cực trị",
        "Số giá trị nguyên của $m$ để $g$ có đúng 7 điểm cực trị thuộc $(-2;5)$"
      ],
      "options": [
        "$0$",
        "$3$",
        "$12$",
        "$7$",
        "$13$",
        "Vô số"
      ],
      "answer": [
        "B",
        "B",
        "F",
        "A"
      ],
      "explanation": "Từ hình vẽ, $f'(u)=\\frac12(u-2)^2-1$ có hai nghiệm $2\\pm\\sqrt2$. Đặt $u=4-m-(x-2)^2$ thì $g'(x)=-2(x-2)f'(u)$. Với $m$ nguyên, $x=2$ luôn là một điểm cực trị. Mỗi nghiệm của $f'$ nhỏ hơn $4-m$ cho thêm hai điểm cực trị.\nCó 3 điểm khi $2-\\sqrt2<4-m<2+\\sqrt2$, tức $m\\in\\{1,2,3\\}$. Có 5 điểm với mọi số nguyên $m\\le0$. Vì $g'$ là đa thức bậc 5 nên không thể có 7 điểm cực trị. Cột II của bản in thiếu hai trường hợp cuối."
    },
    {
      "type": "short",
      "prompt": "Cho $F(x)$ là một nguyên hàm của $f(x)=3x^2-4x+1$ và $F(2)=2$. Tính $F(3)$.",
      "answer": "12",
      "explanation": "Ta có $F(x)=x^3-2x^2+x+C$. Thay $x=2$ được $C=0$. Do đó $F(3)=27-18+3=12$."
    },
    {
      "type": "short",
      "prompt": "Cho hai số thực $a>b>1$ thỏa mãn $\\dfrac1{\\log_b a}+\\dfrac1{\\log_a b}=\\sqrt{2029}$. Tính $P=\\dfrac1{\\log_{ab} b}-\\dfrac1{\\log_{ab} a}$.",
      "answer": "45",
      "explanation": "Đặt $t=\\log_b a>1$. Khi đó $t+1/t=\\sqrt{2029}$ và $P=(1+t)-(1+1/t)=t-1/t>0$. Vì $P^2=2029-4=2025$ nên $P=45$."
    },
    {
      "type": "short",
      "prompt": "Tại một trường học, học sinh nữ chiếm 48%. Tỉ lệ tham gia câu lạc bộ nghệ thuật trong nhóm nữ và nhóm nam lần lượt là 18% và 15%. Chọn ngẫu nhiên một học sinh, biết bạn ấy tham gia câu lạc bộ. Tính xác suất bạn ấy là nam theo đơn vị phần trăm, làm tròn đến số nguyên gần nhất.",
      "answer": "47",
      "explanation": "Xác suất nam và tham gia là $0{,}52\\cdot0{,}15=0{,}078$. Xác suất tham gia là $0{,}078+0{,}48\\cdot0{,}18=0{,}1644$. Tỉ số là $0{,}47445\\ldots$, tương đương khoảng $47\\%$."
    },
    {
      "type": "short",
      "prompt": "Công ty du lịch Ban Mê dự định tổ chức một tour xuyên Việt. Với giá 2 triệu đồng, dự kiến có 150 người tham gia. Cứ giảm 100 000 đồng thì có thêm 20 người tham gia. Giả sử lượng khách thay đổi tuyến tính theo giá và công ty có thể giảm một phần của mức 100 000 đồng. Giá tour bao nhiêu đồng thì doanh thu lớn nhất?",
      "answer": "1375000",
      "explanation": "Gọi $x$ là mức giảm tính bằng đơn vị 100 000 đồng. Doanh thu theo cùng đơn vị là $(20-x)(150+20x)=-20x^2+250x+3000$. Parabol đạt đỉnh tại $x=6{,}25$. Giá tối ưu bằng $(20-6{,}25)\\cdot100000=1375000$ đồng."
    },
    {
      "type": "short",
      "prompt": "Trong không gian $Oxyz$, đường thẳng $d\\colon\\dfrac{x-3}{2}=\\dfrac{y-1}{1}=\\dfrac{z+3}{2}$ cắt mặt phẳng $(P)\\colon x-3y+z+2=0$. Mặt phẳng $(Q)$ chứa $d$ và tạo với $(P)$ góc nhỏ nhất có phương trình $ax-4y+cz+d_0=0$. Tính $a+c+d_0$.",
      "answer": "6",
      "explanation": "Đặt $\\vec u=(2;1;2)$ và $\\vec n=(1;-3;1)$. Pháp tuyến của $(Q)$ phải vuông góc với $\\vec u$. Để góc nhỏ nhất, lấy pháp tuyến cùng phương với hình chiếu của $\\vec n$ lên mặt phẳng vuông góc với $\\vec u$. Ta có $\\vec n-\\frac19\\vec u=\\frac79(1;-4;1)$. Thay điểm $(3;1;-3)$ vào phương trình được $d_0=4$. Tổng cần tìm bằng $1+1+4=6$."
    }
  ]
};

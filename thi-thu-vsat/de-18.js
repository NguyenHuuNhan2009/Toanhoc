// Bản chuyển thể cho Kho đề ThiThử. Xem nguồn và các hiệu đính bên dưới.
window.VSAT_18 = {
  "id": "vsat-18",
  "subject": "Toán",
  "duration": 90,
  "title": "Đề luyện V-SAT môn Toán – Đề 18",
  "source": "Kiểm tra – Đề 2 · Tệp V-SAT Toán 18",
  "edits": [
    "Tài liệu không ghi thời lượng. Bản luyện tập dùng 90 phút.",
    "Câu 10 xét thời điểm dương. Câu 16 ý 1 hỏi giá trị nguyên lớn nhất để có đáp án duy nhất.",
    "Câu 17 chuyển ý cuối về dạng ghép số đo góc. Câu 18 sửa chữ x lặp lại thành z trong phương trình (P) và phương án A.",
    "Câu 19 bổ sung phương án khoảng cách bị thiếu. Câu 22 tính cả mặt đáy như yêu cầu về tổng diện tích các mặt."
  ],
  "questions": [
    {
      "type": "tf",
      "prompt": "Cho dãy số $(u_n)$ với $u_n=\\dfrac{n+1}{n+2}$, $n\\in\\mathbb N^*$.",
      "items": [
        "$u_{n+1}-u_n=\\dfrac1{(n+3)(n+2)}$.",
        "$u_{n+1}<u_n$ với mọi $n\\in\\mathbb N^*$.",
        "Dãy số $(u_n)$ là dãy giảm.",
        "Dãy số $(u_n)$ bị chặn."
      ],
      "answer": [
        true,
        false,
        false,
        true
      ],
      "explanation": "Vì $u_n=1-1/(n+2)$ nên $u_{n+1}-u_n=1/[(n+2)(n+3)]>0$. Dãy tăng và thỏa $2/3\\le u_n<1$, do đó bị chặn."
    },
    {
      "type": "tf",
      "prompt": "Trong không gian $Oxyz$, cho tứ diện $ABCD$ có $A(1;0;0)$, $B(0;1;0)$, $C(0;0;1)$, $D(-2;1;-1)$.",
      "items": [
        "Đường thẳng qua $A$ vuông góc với $(BCD)$ có một vectơ chỉ phương là $(1;2;-2)$.",
        "Góc giữa hai đường thẳng $AB$ và $CD$ bằng $45^\\circ$.",
        "Góc giữa hai mặt phẳng $(ABC)$ và $(BCD)$ làm tròn đến độ bằng $55^\\circ$.",
        "Chân đường cao từ $A$ xuống $(BCD)$ là $H\\left(\\dfrac23;\\dfrac23;\\dfrac23\\right)$."
      ],
      "answer": [
        false,
        true,
        true,
        true
      ],
      "explanation": "a) $\\overrightarrow{BC}\\times\\overrightarrow{BD}=(1;-2;-2)$ là pháp tuyến của $(BCD)$.\nb) Côsin góc giữa hai đường là $3/(3\\sqrt2)=1/\\sqrt2$.\nc) Dùng thêm pháp tuyến $(1;1;1)$ của $(ABC)$ được côsin góc giữa hai mặt phẳng là $1/\\sqrt3$, tương ứng $54{,}74^\\circ$.\nd) Mặt phẳng $(BCD)$ có phương trình $x-2y-2z+2=0$. Chiếu $A$ lên đó được $H=A-\\frac13(1;-2;-2)$."
    },
    {
      "type": "tf",
      "prompt": "Cho hàm số $y=\\dfrac{mx-1}{2x+m}$ có đồ thị $(C_m)$, với $m$ là tham số thực.",
      "items": [
        "Khi $m=2$, đồ thị có tiệm cận ngang $y=1$.",
        "Khi $m=2$, giao điểm các tiệm cận là $I(1;-1)$.",
        "Nếu tiệm cận đứng đi qua $A(-1;\\sqrt2)$ thì $m=2$.",
        "Với mọi $m$, hàm số luôn đồng biến trên mỗi khoảng xác định."
      ],
      "answer": [
        true,
        false,
        true,
        true
      ],
      "explanation": "Hai tiệm cận là $y=m/2$ và $x=-m/2$ vì tại $x=-m/2$ tử số khác 0. Với $m=2$ chúng cắt nhau tại $(-1;1)$. Để tiệm cận đứng qua $A$ cần $-m/2=-1$. Đạo hàm $y'=(m^2+2)/(2x+m)^2$ luôn dương trên miền xác định."
    },
    {
      "type": "tf",
      "prompt": "Tổ I có 8 nam, 7 nữ. Tổ II có 6 nam, 9 nữ. Chọn ngẫu nhiên 6 học sinh từ 30 học sinh của hai tổ. Gọi $A$ là biến cố chọn được 6 nam hoặc 6 nữ, $B$ là biến cố chọn được 3 học sinh mỗi tổ.",
      "items": [
        "$P(A)=\\dfrac{121}{6525}$.",
        "$P(B)=\\dfrac{91}{261}$.",
        "$P(A\\mid B)=\\dfrac{116}{5915}$.",
        "$P(B\\mid A)=\\dfrac{580}{1573}$."
      ],
      "answer": [
        true,
        true,
        true,
        true
      ],
      "explanation": "Có $\\binom{30}6=593775$ cách chọn. Số cách thuận lợi cho $A$ là $\\binom{14}6+\\binom{16}6=11011$, cho $B$ là $\\binom{15}3^2=207025$ và cho $A\\cap B$ là $\\binom83\\binom63+\\binom73\\binom93=4060$. Chia hai số đầu cho 593775 được hai xác suất đầu. Hai xác suất có điều kiện lần lượt là $4060/207025$ và $4060/11011$, đúng bằng hai phân số đã cho."
    },
    {
      "type": "tf",
      "prompt": "Cho $f(x)=2\\cos x$ và $g(x)=2\\sin^2\\dfrac x2$. Xét các đẳng thức nguyên hàm dưới đây trên từng khoảng xác định.",
      "items": [
        "$\\displaystyle\\int f(x)\\,dx=2\\sin x+C$.",
        "$\\displaystyle\\int g(x)\\,dx=-\\cos x+C$.",
        "$\\displaystyle\\int[f(x)+g(x)]\\,dx=x+\\sin x+C$.",
        "$\\displaystyle\\int\\dfrac{f(x)}{g(x)-1}\\,dx=2x+C$ khi $g(x)\\ne1$."
      ],
      "answer": [
        true,
        false,
        true,
        false
      ],
      "explanation": "Ta có $g(x)=1-\\cos x$. Nguyên hàm của $f$ và $g$ lần lượt là $2\\sin x+C$ và $x-\\sin x+C$. Tổng $f+g=1+\\cos x$. Khi $g\\ne1$, thương $f/(g-1)=-2$ nên nguyên hàm là $-2x+C$."
    },
    {
      "type": "tf",
      "prompt": "Trong không gian $Oxyz$, cho $A(6;1;0)$, $B(-1;3;2)$ và $C(1;-1;1)$.",
      "items": [
        "Trọng tâm tam giác $ABC$ là $I(2;1;1)$.",
        "Nếu $C$ là trọng tâm tam giác $ABE$ thì $E(-2;-7;1)$.",
        "Khoảng cách từ $A$ đến $(Oyz)$ bằng $\\sqrt{37}$.",
        "Xét $M\\in(Oyz)$ thỏa $\\lvert\\overrightarrow{MA}+\\overrightarrow{MB}+\\overrightarrow{MC}\\rvert=3\\sqrt5$. Giá trị lớn nhất của $AM$ bằng $\\sqrt{37}$."
      ],
      "answer": [
        true,
        true,
        false,
        false
      ],
      "explanation": "a, b) Lấy trung bình tọa độ được $I(2;1;1)$. Từ $E=3C-A-B$ được $E(-2;-7;1)$.\nc) Khoảng cách đến mặt phẳng $x=0$ là 6.\nd) Điều kiện tương đương $MI=\\sqrt5$. Do $M(0;y;z)$, ta có $(y-1)^2+(z-1)^2=1$. Đường tròn này có tâm $(0;1;1)$ và bán kính 1. Hình chiếu của $A$ là $(0;1;0)$, cách điểm xa nhất trên đường tròn 2 đơn vị. Vậy $AM_{\\max}=\\sqrt{36+4}=\\sqrt{40}$."
    },
    {
      "type": "tf",
      "prompt": "Một hộ dệt lụa sản xuất $x$ mét vải mỗi ngày, $1\\le x\\le18$. Chi phí sản xuất tính bằng nghìn đồng là $C(x)=x^3-3x^2-20x+500$. Mỗi ngày hộ bán hết sản phẩm với giá 220 nghìn đồng/m. Gọi $B(x)$ và $L(x)$ lần lượt là doanh thu và lợi nhuận tính bằng nghìn đồng.",
      "items": [
        "$B(x)=220x$.",
        "$L(x)=-x^3+3x^2+220x-500$.",
        "Để đạt lợi nhuận tối đa, hộ cần sản xuất và bán 10 m vải mỗi ngày.",
        "Lợi nhuận tối đa là 1 000 nghìn đồng mỗi ngày."
      ],
      "answer": [
        true,
        false,
        true,
        false
      ],
      "explanation": "Doanh thu là $220x$ nên $L(x)=B(x)-C(x)=-x^3+3x^2+240x-500$. Đạo hàm $L'(x)=-3(x-10)(x+8)$ đổi dấu từ dương sang âm tại 10 trên đoạn đã cho. Lợi nhuận tối đa là $L(10)=1200$ nghìn đồng."
    },
    {
      "type": "tf",
      "figure": "d18q8",
      "imageAlt": "Hình chóp S.ABC có SA = AB = a, AC = a√3. SA vuông góc với đáy và góc ABC vuông.",
      "prompt": "Cho hình chóp $S.ABC$ với $SA\\perp(ABC)$, $AB\\perp BC$, $SA=AB=a$ và $AC=a\\sqrt3$.",
      "items": [
        "$BC\\perp(SAB)$.",
        "Góc giữa $SC$ và $(SAB)$ bằng $\\widehat{CSA}$.",
        "$\\tan\\widehat{CSB}=1$.",
        "Góc giữa $SC$ và $(SAB)$ bằng $60^\\circ$."
      ],
      "answer": [
        true,
        false,
        true,
        false
      ],
      "explanation": "Vì $BC$ vuông góc với $SA$ và $AB$ nên $BC\\perp(SAB)$. Hình chiếu của $SC$ lên $(SAB)$ là $SB$, do đó góc cần tìm là $\\widehat{CSB}$. Ta có $BC=\\sqrt{AC^2-AB^2}=a\\sqrt2$ và $SB=a\\sqrt2$. Vậy tang của góc bằng 1, tức góc bằng $45^\\circ$."
    },
    {
      "type": "tf",
      "prompt": "Tung lần lượt hai đồng xu cân đối, đồng chất và độc lập. Gọi $A$ là biến cố đồng xu thứ hai xuất hiện mặt sấp (S), $B$ là biến cố đồng xu thứ nhất xuất hiện mặt ngửa (N).",
      "items": [
        "Xác suất đồng thứ hai xuất hiện S, biết đồng thứ nhất xuất hiện N, là $P(A\\mid B)$.",
        "$P(A\\cap B)=\\dfrac14$.",
        "$P(B)=\\dfrac14$.",
        "Biết đồng thứ nhất xuất hiện N, xác suất đồng thứ hai xuất hiện S bằng $\\dfrac12$."
      ],
      "answer": [
        true,
        true,
        false,
        true
      ],
      "explanation": "Bốn kết quả $SS,SN,NS,NN$ đồng khả năng. Biến cố $B$ gồm $NS,NN$ nên $P(B)=1/2$. Giao $A\\cap B$ chỉ gồm $NS$ nên có xác suất $1/4$. Vậy $P(A\\mid B)=(1/4)/(1/2)=1/2$."
    },
    {
      "type": "choice",
      "context": "Một chất điểm chuyển động theo phương trình $S(t)=-\\dfrac12t^3+9t^2$, trong đó $t$ tính bằng giây và $S$ tính bằng mét.",
      "prompt": "Tính gia tốc của chất điểm tại thời điểm $t>0$ mà vận tốc bằng 0.",
      "options": [
        "$-9$ m/s²",
        "$9$ m/s²",
        "$-18$ m/s²",
        "$18$ m/s²"
      ],
      "answer": "C",
      "explanation": "Vận tốc $v(t)=S'(t)=-\\frac32t^2+18t$ bằng 0 tại $t=0$ và $t=12$. Lấy nghiệm dương, gia tốc là $a(12)=-3\\cdot12+18=-18$ m/s²."
    },
    {
      "type": "choice",
      "context": "Một chất điểm chuyển động theo phương trình $S(t)=-\\dfrac12t^3+9t^2$, trong đó $t$ tính bằng giây và $S$ tính bằng mét.",
      "prompt": "Trong các khoảng thời gian sau, vận tốc giảm trên toàn bộ khoảng nào?",
      "options": [
        "$(2;3)$",
        "$(0;4)$",
        "$(1;7)$",
        "$(6;8)$"
      ],
      "answer": "D",
      "explanation": "Ta có $v'(t)=S''(t)=-3t+18<0$ khi $t>6$. Chỉ khoảng $(6;8)$ nằm trọn trong miền này."
    },
    {
      "type": "choice",
      "context": "Một chất điểm chuyển động theo phương trình $S(t)=-\\dfrac12t^3+9t^2$, trong đó $t$ tính bằng giây và $S$ tính bằng mét.",
      "prompt": "Tính quãng đường chất điểm đi được trong 2 giây đầu, theo mét.",
      "options": [
        "$30$",
        "$31$",
        "$32$",
        "$33$"
      ],
      "answer": "C",
      "explanation": "Vận tốc $v(t)=\\frac32t(12-t)$ không âm trên $[0;2]$. Quãng đường đi được là $S(2)-S(0)=-4+36=32$ m."
    },
    {
      "type": "choice",
      "context": "Một vườn thú ghi lại tuổi thọ của 20 con hổ và thu được kết quả trong bảng.",
      "table": [
        [
          "Tuổi thọ (năm)",
          "Số con hổ"
        ],
        [
          "$[14;15)$",
          "1"
        ],
        [
          "$[15;16)$",
          "3"
        ],
        [
          "$[16;17)$",
          "8"
        ],
        [
          "$[17;18)$",
          "6"
        ],
        [
          "$[18;19)$",
          "2"
        ]
      ],
      "prompt": "Khoảng biến thiên của mẫu số liệu ghép nhóm này bằng bao nhiêu năm?",
      "options": [
        "$3$",
        "$4$",
        "$5$",
        "$6$"
      ],
      "answer": "C",
      "explanation": "Lấy đầu mút phải của nhóm cuối trừ đầu mút trái của nhóm đầu được $19-14=5$ năm."
    },
    {
      "type": "choice",
      "context": "Một vườn thú ghi lại tuổi thọ của 20 con hổ và thu được kết quả trong bảng.",
      "table": [
        [
          "Tuổi thọ (năm)",
          "Số con hổ"
        ],
        [
          "$[14;15)$",
          "1"
        ],
        [
          "$[15;16)$",
          "3"
        ],
        [
          "$[16;17)$",
          "8"
        ],
        [
          "$[17;18)$",
          "6"
        ],
        [
          "$[18;19)$",
          "2"
        ]
      ],
      "prompt": "Nhóm nào chứa tứ phân vị thứ nhất của mẫu số liệu?",
      "options": [
        "$[14;15)$",
        "$[15;16)$",
        "$[16;17)$",
        "$[17;18)$"
      ],
      "answer": "C",
      "explanation": "Tần số tích lũy là $1,4,12,18,20$. Vị trí $n/4=5$ thuộc nhóm thứ ba, tức $[16;17)$."
    },
    {
      "type": "choice",
      "context": "Một vườn thú ghi lại tuổi thọ của 20 con hổ và thu được kết quả trong bảng.",
      "table": [
        [
          "Tuổi thọ (năm)",
          "Số con hổ"
        ],
        [
          "$[14;15)$",
          "1"
        ],
        [
          "$[15;16)$",
          "3"
        ],
        [
          "$[16;17)$",
          "8"
        ],
        [
          "$[17;18)$",
          "6"
        ],
        [
          "$[18;19)$",
          "2"
        ]
      ],
      "prompt": "Nhóm nào chứa tứ phân vị thứ ba của mẫu số liệu?",
      "options": [
        "$[15;16)$",
        "$[16;17)$",
        "$[17;18)$",
        "$[18;19)$"
      ],
      "answer": "C",
      "explanation": "Vị trí $3n/4=15$ lớn hơn tần số tích lũy của ba nhóm đầu là 12 và không vượt quá 18. Vậy $Q_3$ thuộc nhóm $[17;18)$."
    },
    {
      "type": "match",
      "prompt": "Cho hàm số $y=\\dfrac13x^3-mx^2+(m+1)x-1$ với tham số $m$. Ghép mỗi yêu cầu với đáp án tương ứng.",
      "items": [
        "Giá trị nguyên lớn nhất của $m$ để hàm số đồng biến trên $(1;+\\infty)$",
        "Giá trị $m$ để hàm số đạt cực tiểu tại $x=0$",
        "Giá trị $m$ để hàm số đạt cực đại tại $x=-1$",
        "Gọi $k$ là giá trị $m$ để hàm số đạt cực đại tại $x=-2$. Tìm nghiệm của $2^{x+k}=4$."
      ],
      "options": [
        "$-1$",
        "$1$",
        "$-3$",
        "$3$",
        "$-\\dfrac23$",
        "$\\dfrac23$"
      ],
      "answer": [
        "B",
        "A",
        "E",
        "D"
      ],
      "explanation": "Ta có $y'=x^2-2mx+m+1$ và $y''=2x-2m$.\n1) Với $m=1$, $y'=(x-1)^2+1>0$. Với mọi số nguyên $m\\ge2$, $y'(m)=-m^2+m+1<0$. Vậy giá trị nguyên lớn nhất là 1.\n2) $y'(0)=0$ cho $m=-1$, khi đó $y''(0)>0$.\n3) $y'(-1)=2+3m=0$ cho $m=-2/3$ và $y''(-1)<0$.\n4) $y'(-2)=5+5m=0$ cho $k=-1$ và $y''(-2)<0$. Giải $x-1=2$ được $x=3$."
    },
    {
      "type": "match",
      "figure": "d18q17",
      "imageAlt": "Hình lập phương ABCD.A′B′C′D′ với các đường chéo BD, B′D′ và CD′.",
      "prompt": "Cho hình lập phương $ABCD.A'B'C'D'$ cạnh 1. Ghép mỗi đại lượng với kết quả đúng. Các góc tính theo độ.",
      "items": [
        "Khoảng cách giữa $AB$ và $B'C'$",
        "Góc giữa $AB$ và $B'D'$",
        "Góc giữa $CD'$ và $BD$",
        "Số đo góc nhị diện $[A,BB',C']$"
      ],
      "options": [
        "$60$",
        "$120$",
        "$1$",
        "$45$",
        "$30$",
        "$90$"
      ],
      "answer": [
        "C",
        "D",
        "A",
        "F"
      ],
      "explanation": "1) Đoạn $BB'$ là đoạn vuông góc chung, độ dài bằng 1.\n2) Vì $B'D'\\parallel BD$, góc với $AB$ bằng $45^\\circ$.\n3) Chọn các trục theo $AB,AD,AA'$. Hai vectơ $(-1;0;1)$ và $(-1;1;0)$ có côsin góc bằng $1/2$, cho góc $60^\\circ$.\n4) Cắt hai mặt bởi mặt đáy vuông góc $BB'$ được góc $ABC$ bằng $90^\\circ$."
    },
    {
      "type": "match",
      "prompt": "Trong không gian $Oxyz$, cho mặt phẳng $(P)\\colon2x-y+z-2=0$ và ba điểm $A(1;-1;0)$, $B(2;0;1)$, $C(1;2;-1)$. Ghép mỗi mặt phẳng với phương trình tương ứng.",
      "items": [
        "Qua $A$ và vuông góc với $BC$",
        "Qua $A$ và song song với $(P)$",
        "Qua cả ba điểm $A,B,C$",
        "Qua $A,B$ và vuông góc với $(P)$"
      ],
      "options": [
        "$2x-y+z-3=0$",
        "$x-2y+2z-3=0$",
        "$4x-y-3z-5=0$",
        "$2x-y+3z-3=0$",
        "$x+y+z=0$",
        "$2x+y-3z-1=0$"
      ],
      "answer": [
        "B",
        "A",
        "C",
        "F"
      ],
      "explanation": "Các pháp tuyến tương ứng là $-\\overrightarrow{BC}=(1;-2;2)$, $\\vec n_P=(2;-1;1)$, $\\overrightarrow{AC}\\times\\overrightarrow{AB}=(4;-1;-3)$ và $\\overrightarrow{AB}\\times\\vec n_P=(2;1;-3)$. Lần lượt dùng điều kiện mặt phẳng đi qua $A$ để tìm hằng số tự do."
    },
    {
      "type": "match",
      "prompt": "Cho bốn điểm $A(0;1;1)$, $B(-1;0;3)$, $C(0;0;2)$ và $D(1;1;-2)$. Ghép mỗi đại lượng với giá trị tương ứng.",
      "items": [
        "Độ dài $\\lVert\\overrightarrow{AB}\\times\\overrightarrow{AC}\\rVert$",
        "Khoảng cách từ $C$ đến đường thẳng $AB$",
        "Khoảng cách từ trung điểm $M$ của $CD$ đến $(ABC)$",
        "Khoảng cách từ $D$ đến $(ABC)$"
      ],
      "options": [
        "$\\dfrac{\\sqrt3}2$",
        "$\\sqrt3$",
        "$\\dfrac4{\\sqrt3}$",
        "$\\dfrac2{\\sqrt3}$",
        "$\\dfrac1{\\sqrt2}$",
        "$\\dfrac1{\\sqrt3}$"
      ],
      "answer": [
        "B",
        "E",
        "F",
        "D"
      ],
      "explanation": "Ta có $\\overrightarrow{AB}\\times\\overrightarrow{AC}=(1;1;1)$, độ dài $\\sqrt3$. Khoảng cách từ $C$ đến $AB$ là $\\sqrt3/\\sqrt6=1/\\sqrt2$. Mặt phẳng $(ABC)$ có phương trình $x+y+z-2=0$, nên khoảng cách từ $D$ đến đó là $2/\\sqrt3$. Vì $C\\in(ABC)$ và $M$ là trung điểm $CD$, khoảng cách từ $M$ bằng một nửa, tức $1/\\sqrt3$."
    },
    {
      "type": "match",
      "figure": "d18q20",
      "imageAlt": "Đồ thị y = f′(x) cắt trục hoành lần lượt tại −1, 1 và 4, đổi dấu qua mỗi giao điểm.",
      "prompt": "Cho $f$ là đa thức bậc bốn có đồ thị đạo hàm $y=f'(x)$ như hình. Đặt $g(x)=f(-x^2+3x-m)$. Ghép mỗi yêu cầu với kết quả tương ứng.",
      "items": [
        "Số điểm cực trị của $g$ khi $m=1$",
        "Số giá trị nguyên của $m$ để $g$ có đúng 3 điểm cực trị",
        "Số giá trị nguyên của $m$ để $g$ có đúng 5 điểm cực trị",
        "Số giá trị nguyên của $m$ để $g$ có 7 điểm cực trị đều thuộc $(-2;5)$"
      ],
      "options": [
        "$2$",
        "$3$",
        "$5$",
        "$7$",
        "$12$",
        "$13$"
      ],
      "answer": [
        "C",
        "A",
        "B",
        "D"
      ],
      "explanation": "Đặt $u=9/4-m-(x-3/2)^2$ và $T=9/4-m$. Ngoài $x=3/2$, mỗi nghiệm trong $-1,1,4$ nhỏ hơn $T$ cho hai cực trị. Với $m=1$ có 5 điểm. Để có 3 điểm cần $-1<T<1$, tức $m=2,3$ khi $m$ nguyên. Để có 5 điểm cần $1<T<4$, tức $m=-1,0,1$.\nĐể đủ 7 điểm trong $(-2;5)$ cần $T>4$ và $\\sqrt{T+1}<7/2$. Tương đương $-9<m<-7/4$, có 7 số nguyên từ $-8$ đến $-2$."
    },
    {
      "type": "short",
      "prompt": "Cho hình vuông $C_1$ cạnh 1. Nối các trung điểm cạnh của $C_1$ được hình vuông $C_2$. Lặp lại thao tác này để được dãy hình vuông $C_1,C_2,C_3,\\ldots$. Gọi $S_{10}$ là tổng diện tích của 10 hình vuông đầu tiên. Tính $512S_{10}$.",
      "answer": "1023",
      "explanation": "Đường chéo của hình vuông mới bằng cạnh hình trước nên mỗi diện tích bằng một nửa diện tích liền trước. Vậy $S_{10}=\\dfrac{1-(1/2)^{10}}{1-1/2}$ và $512S_{10}=1023$."
    },
    {
      "type": "short",
      "prompt": "Độ dốc của một mặt là tang của góc giữa mặt đó và mặt phẳng nằm ngang. Kim tự tháp Memphis ở Tennessee (Mỹ) có dạng hình chóp tứ giác đều. Tổng diện tích tất cả các mặt, kể cả đáy, bằng 80 300 m². Độ dốc của mặt bên bằng $49/45$. Tính chiều cao của kim tự tháp theo mét, làm tròn đến hàng đơn vị.",
      "answer": "98",
      "explanation": "Gọi $u$ là nửa cạnh đáy, $h$ là chiều cao. Ta có $h=49u/45$ và trung đoạn $l=\\sqrt{u^2+h^2}$. Diện tích toàn phần bằng $4u^2+4ul=80300$. Thay $l=u\\sqrt{1+(49/45)^2}$ được $u\\approx90$ m, nên $h\\approx98$ m."
    },
    {
      "type": "short",
      "figure": "d18q23",
      "imageAlt": "Đồ thị hàm bậc ba đạt cực đại tại (−1, 4), cực tiểu tại (1, 0) và đi qua điểm (0, 2).",
      "prompt": "Cho hàm số bậc ba $y=f(x)$ có đồ thị như hình. Tổng số tiệm cận ngang và tiệm cận đứng của đồ thị $y=g(x)=\\dfrac{(x+1)(x^2-1)}{f^2(x)-2f(x)}$ là bao nhiêu?",
      "answer": "6",
      "explanation": "Từ hai cực trị và $f(0)=2$ suy ra $f(x)=x^3-3x+2=(x-1)^2(x+2)$. Mẫu số là $f(x)[f(x)-2]=(x-1)^2(x+2)x(x^2-3)$. Tử số chỉ khử được một nhân tử $x-1$. Có 5 tiệm cận đứng $x=-2,-\\sqrt3,0,1,\\sqrt3$. Bậc tử nhỏ hơn bậc mẫu nên còn có tiệm cận ngang $y=0$. Tổng là 6."
    },
    {
      "type": "short",
      "figure": "d18q24",
      "imageAlt": "Bể cá hình hộp chữ nhật không nắp, cao 1,5 mét.",
      "prompt": "Thiết kế một bể nuôi cá Koi dạng hình hộp chữ nhật không nắp, cao 150 cm, thể tích 900 m³. Chi phí làm mặt bên là 2,8 triệu đồng/m² và làm đáy là 4 triệu đồng/m². Tính chi phí thấp nhất, làm tròn đến hàng đơn vị triệu đồng.",
      "answer": "2812",
      "explanation": "Gọi hai kích thước đáy là $x,y$ tính bằng mét. Ta có $xy=900/1{,}5=600$. Chi phí theo triệu đồng là $2400+8{,}4(x+y)$. Vì $x+y\\ge2\\sqrt{600}$, chi phí nhỏ nhất đạt khi đáy vuông, bằng $2400+16{,}8\\sqrt{600}\\approx2811{,}514$. Làm tròn được 2812 triệu đồng."
    },
    {
      "type": "short",
      "figure": "d18q25",
      "imageAlt": "Khi x tăng, f′ giảm từ +∞ đến −1 tại −2, tăng lên 3 tại 2 rồi giảm đến −∞.",
      "prompt": "Hàm số $f$ có đạo hàm liên tục trên $\\mathbb R$. Bảng dưới đây mô tả sự biến thiên của $f'$. Đặt $g(x)=f\\left(\\dfrac{x^2+1}x\\right)$. Tìm số điểm cực trị của $g$.",
      "answer": "6",
      "explanation": "Đặt $u=x+1/x$, ta có $g'(x)=(1-1/x^2)f'(u)$. Bảng cho thấy $f'$ có ba nghiệm, lần lượt nhỏ hơn $-2$, nằm giữa $-2$ và 2, lớn hơn 2. Vì $\\lvert u\\rvert\\ge2$, chỉ hai nghiệm ngoài cho nghiệm theo $x$, mỗi nghiệm cho hai điểm đổi dấu. Tại $x=\\pm1$, thừa số đầu đổi dấu và $f'(\\pm2)\\ne0$. Tổng cộng có $4+2=6$ điểm cực trị."
    }
  ]
};

// Bản chuyển thể cho Kho đề ThiThử. Xem nguồn và các hiệu đính bên dưới.
window.VSAT_19 = {
  "id": "vsat-19",
  "subject": "Toán",
  "duration": 90,
  "title": "Đề luyện V-SAT môn Toán – Đề 19",
  "source": "VSAT – Đề 03 · Tệp V-SAT Toán 19",
  "edits": [
    "Tài liệu không ghi thời lượng. Bản luyện tập dùng 90 phút.",
    "Câu 5 nêu rõ quy ước về họ nguyên hàm. Câu 10–12 bổ sung vận tốc ban đầu bằng 0 để xác định tốc độ và quãng đường.",
    "Câu 18 thay một lựa chọn trùng giá trị ở cột II. Câu 19 bổ sung định nghĩa H là trung điểm AB.",
    "Câu 24 dùng giá theo tấn. Câu 25 nhập xác suất theo thang từ 0 đến 1."
  ],
  "questions": [
    {
      "type": "tf",
      "prompt": "Cho dãy số $(u_n)$ có số hạng tổng quát $u_n=1-\\dfrac1n$, $n\\ge1$.",
      "items": [
        "$u_3=\\dfrac23$.",
        "$u_7-u_8=\\dfrac1{56}$.",
        "$u_{n+1}-u_n=-\\dfrac1{n(n+1)}$.",
        "Dãy số $(u_n)$ là dãy tăng."
      ],
      "answer": [
        true,
        false,
        false,
        true
      ],
      "explanation": "Ta có $u_3=1-1/3=2/3$ và $u_7-u_8=1/8-1/7=-1/56$. Hiệu $u_{n+1}-u_n=1/n-1/(n+1)=1/[n(n+1)]$ luôn dương nên dãy tăng."
    },
    {
      "type": "tf",
      "prompt": "Trong hệ tọa độ $Oxyz$, cho $A(0;3;1)$, $B(1;0;-1)$ và $C(-2;1;1)$. Gọi $(P)$ là mặt phẳng qua ba điểm $A,B,C$.",
      "items": [
        "Trọng tâm tam giác $ABC$ là $G\\left(-\\dfrac13;\\dfrac43;\\dfrac13\\right)$.",
        "Mặt phẳng qua $A$ và vuông góc với $BC$ là $(Q)\\colon3x-y-2z-5=0$.",
        "Một vectơ pháp tuyến của $(P)$ là $(1;-2;2)$.",
        "Mặt phẳng $(P)$ đi qua $M(-2;5;3)$."
      ],
      "answer": [
        true,
        false,
        false,
        true
      ],
      "explanation": "a) Lấy trung bình ba tọa độ tương ứng được $G(-1/3;4/3;1/3)$.\nb) Pháp tuyến có thể chọn là $-\\overrightarrow{BC}=(3;-1;-2)$ nhưng qua $A$ thì phương trình phải là $3x-y-2z+5=0$.\nc, d) Tích có hướng của $\\overrightarrow{AB}$ và $\\overrightarrow{AC}$ bằng $(-4;4;-8)$. Vậy $(P)\\colon x-y+2z+1=0$. Thay $M$ vào được $-2-5+6+1=0$."
    },
    {
      "type": "tf",
      "prompt": "Cho hàm số $y=\\dfrac{-x^2-3x+4}{x-3}$ có đồ thị $(C)$.",
      "items": [
        "Đồ thị có tiệm cận xiên $y=-x-6$.",
        "Đồ thị nhận $I(3;-9)$ làm tâm đối xứng.",
        "Đồ thị có hai điểm cực trị nằm ở hai phía của trục $Oy$.",
        "Đồ thị không cắt trục $Ox$."
      ],
      "answer": [
        true,
        true,
        true,
        false
      ],
      "explanation": "Chia đa thức được $y=-x-6-14/(x-3)$. Hai tiệm cận $x=3$ và $y=-x-6$ cắt nhau tại tâm $I(3;-9)$. Đạo hàm $y'=-1+14/(x-3)^2$ đổi dấu tại $3\\pm\\sqrt{14}$, hai số trái dấu. Tử số bằng 0 khi $x=-4$ hoặc $x=1$, nên đồ thị cắt trục hoành tại hai điểm."
    },
    {
      "type": "tf",
      "prompt": "Một hộp có 3 quả bóng xanh và 4 quả bóng đỏ, cùng kích thước và khối lượng. Lấy ngẫu nhiên một quả, ghi lại màu rồi bỏ lại vào hộp. Lặp lại một lần nữa. Gọi $A$ là biến cố lấy được bóng xanh ở lần đầu, $B$ là biến cố lấy được bóng đỏ ở lần thứ hai.",
      "items": [
        "$P(A\\mid B)=\\dfrac37$.",
        "$P(A\\mid\\overline B)=\\dfrac47$.",
        "$P(B\\mid\\overline A)=\\dfrac37$.",
        "$A$ và $B$ là hai biến cố độc lập."
      ],
      "answer": [
        true,
        false,
        false,
        true
      ],
      "explanation": "Vì bóng được hoàn lại, hai lần lấy độc lập. Do đó $P(A\\mid B)=P(A\\mid\\overline B)=P(A)=3/7$, còn $P(B\\mid\\overline A)=P(B)=4/7$."
    },
    {
      "type": "tf",
      "prompt": "Cho hàm số $f(x)=\\dfrac{x^7+8}x$. Xét các phát biểu trên từng khoảng xác định. Kí hiệu $\\int f(x)\\,dx$ chỉ toàn bộ họ nguyên hàm.",
      "items": [
        "$f(x)=x^6+\\dfrac8x$.",
        "$\\displaystyle\\int f(x)\\,dx=\\int x^6\\,dx-\\int\\dfrac8x\\,dx$.",
        "$\\displaystyle\\int f(x)\\,dx=\\int x^6\\,dx+\\int\\dfrac8x\\,dx$.",
        "$\\displaystyle\\int f(x)\\,dx=\\dfrac{x^7}7+8\\ln\\lvert x\\rvert$."
      ],
      "answer": [
        true,
        false,
        true,
        false
      ],
      "explanation": "Với $x\\ne0$, ta có $f(x)=x^6+8/x$. Tích phân bất định của tổng bằng tổng các tích phân bất định. Họ nguyên hàm là $x^7/7+8\\ln\\lvert x\\rvert+C$. Ý d chỉ nêu một nguyên hàm, thiếu hằng số tùy ý."
    },
    {
      "type": "tf",
      "prompt": "Trong không gian $Oxyz$, cho tam giác $ABC$ có $A(1;0;3)$, $B(0;1;-1)$, $C(3;-2;5)$. Gọi $I$ là trung điểm của $AC$.",
      "items": [
        "Đường thẳng $BI$ có vectơ chỉ phương $\\overrightarrow{BI}=(2;-2;3)$.",
        "Đường thẳng $BC$ có một vectơ chỉ phương là $(1;-1;2)$.",
        "Góc giữa hai đường thẳng $AB$ và $AC$ bằng góc $A$ của tam giác $ABC$.",
        "Chân đường cao từ $A$ của tam giác $ABC$ là $H\\left(\\dfrac53;-\\dfrac23;\\dfrac73\\right)$."
      ],
      "answer": [
        false,
        true,
        false,
        true
      ],
      "explanation": "Ta có $I(2;-1;4)$, nên $\\overrightarrow{BI}=(2;-2;5)$. Mặt khác $\\overrightarrow{BC}=3(1;-1;2)$. Vì $\\overrightarrow{AB}\\cdot\\overrightarrow{AC}=-12$, góc $A$ tù nên không bằng góc giữa hai đường thẳng. Đặt $H=B+t(1;-1;2)$. Từ $AH\\perp BC$ suy ra $6t=10$, cho $H(5/3;-2/3;7/3)$."
    },
    {
      "type": "tf",
      "prompt": "Ông Nam cần xây bể nước hình hộp chữ nhật không nắp để tưới cây. Thể tích bể là 36 m³, chiều dài gấp đôi chiều rộng và chiều rộng không quá 4 m. Chi phí cho mỗi mét vuông bề mặt là như nhau. Gọi $x$ (m) là chiều rộng của bể, $0<x\\le4$.",
      "items": [
        "Chiều dài của bể là $2x$ m.",
        "Chiều cao của bể là $\\dfrac{18}{x^2}$ m.",
        "Tổng diện tích các mặt cần xây là $2x^2+\\dfrac{108}x$ m².",
        "Chi phí vật liệu nhỏ nhất khi chiều cao bể bằng 3 m."
      ],
      "answer": [
        true,
        true,
        true,
        false
      ],
      "explanation": "Đáy có diện tích $2x^2$, nên chiều cao là $36/(2x^2)=18/x^2$. Diện tích cần xây gồm đáy và bốn mặt bên, bằng $S=2x^2+6x\\cdot18/x^2$. Đạo hàm $S'=4(x^3-27)/x^2$ đổi dấu từ âm sang dương tại $x=3$. Khi đó chiều cao là $18/9=2$ m."
    },
    {
      "type": "tf",
      "prompt": "Cho hình chóp $S.ABCD$ có đáy là hình vuông cạnh $a$. Tam giác $SAB$ đều và nằm trong mặt phẳng vuông góc với $(ABCD)$. Gọi $H$ là trung điểm của $AB$.",
      "items": [
        "$SH\\perp(ABCD)$.",
        "Góc giữa $SC$ và $(ABCD)$ bằng $\\widehat{SCA}$.",
        "$CH=\\dfrac{a\\sqrt5}2$.",
        "Gọi $\\alpha$ là góc giữa $SC$ và $(ABCD)$. Khi đó $\\cos\\alpha=\\dfrac34$."
      ],
      "answer": [
        true,
        false,
        true,
        false
      ],
      "explanation": "Vì $SH\\perp AB$ trong mặt phẳng $(SAB)$ vuông góc với đáy nên $SH\\perp(ABCD)$. Hình chiếu của $SC$ là $HC$, góc cần tìm là $\\widehat{SCH}$. Ta có $CH=\\sqrt{BC^2+BH^2}=a\\sqrt5/2$ và $SH=a\\sqrt3/2$. Do đó $SC=a\\sqrt2$, $\\cos\\alpha=CH/SC=\\sqrt{10}/4$."
    },
    {
      "type": "tf",
      "prompt": "Lớp 12A có 40 học sinh, gồm 25 bạn tham gia câu lạc bộ Tiếng Anh, 16 bạn tham gia câu lạc bộ Toán và 12 bạn tham gia cả hai. Chọn ngẫu nhiên một học sinh. Gọi $A,B$ lần lượt là biến cố bạn ấy tham gia câu lạc bộ Tiếng Anh và câu lạc bộ Toán.",
      "items": [
        "$P(A)=0{,}4$.",
        "$P(B)=0{,}625$.",
        "$P(A\\mid B)=0{,}75$.",
        "$P(B\\mid A)=0{,}48$."
      ],
      "answer": [
        false,
        false,
        true,
        true
      ],
      "explanation": "Ta có $P(A)=25/40=0{,}625$, $P(B)=16/40=0{,}4$. Từ 12 học sinh tham gia cả hai câu lạc bộ, ta được $P(A\\mid B)=12/16=0{,}75$ và $P(B\\mid A)=12/25=0{,}48$."
    },
    {
      "type": "choice",
      "context": "Một vật chuyển động trên một đường thẳng từ điểm $O$ với vận tốc ban đầu bằng 0. Tại thời điểm $t$ giây sau khi xuất phát, gia tốc là $a(t)=-0{,}8t+4$ (m/s²).",
      "prompt": "Tìm gia tốc lớn nhất của vật trong thời gian từ giây thứ 1 đến giây thứ 3, theo m/s².",
      "options": [
        "$3{,}2$",
        "$2{,}6$",
        "$4{,}8$",
        "$6{,}4$"
      ],
      "answer": "A",
      "explanation": "Hàm $a(t)$ bậc nhất có hệ số góc âm nên giảm trên $[1;3]$. Giá trị lớn nhất là $a(1)=4-0{,}8=3{,}2$ m/s²."
    },
    {
      "type": "choice",
      "context": "Một vật chuyển động trên một đường thẳng từ điểm $O$ với vận tốc ban đầu bằng 0. Tại thời điểm $t$ giây sau khi xuất phát, gia tốc là $a(t)=-0{,}8t+4$ (m/s²).",
      "prompt": "Tốc độ của vật giảm trên khoảng thời gian nào dưới đây?",
      "options": [
        "$[5;6]$",
        "$[2;4]$",
        "$[4;5]$",
        "$[1;3]$"
      ],
      "answer": "A",
      "explanation": "Từ $v(0)=0$ suy ra $v(t)=4t-0{,}4t^2=0{,}4t(10-t)$. Vận tốc dương với $0<t<10$, còn gia tốc âm khi $t>5$. Do đó trong các khoảng đã cho, tốc độ giảm trên $[5;6]$."
    },
    {
      "type": "choice",
      "context": "Một vật chuyển động trên một đường thẳng từ điểm $O$ với vận tốc ban đầu bằng 0. Tại thời điểm $t$ giây sau khi xuất phát, gia tốc là $a(t)=-0{,}8t+4$ (m/s²).",
      "prompt": "Tính quãng đường vật đi từ giây thứ 5 đến giây thứ 11 theo mét, làm tròn đến hàng phần mười.",
      "options": [
        "$35{,}5$",
        "$31{,}2$",
        "$33{,}3$",
        "$37{,}4$"
      ],
      "answer": "A",
      "explanation": "Vận tốc $v(t)=4t-0{,}4t^2$ đổi dấu tại $t=10$. Đặt $F(t)=2t^2-2t^3/15$. Quãng đường là $F(10)-F(5)+F(10)-F(11)=532/15\\approx35{,}5$ m."
    },
    {
      "type": "choice",
      "context": "Bảng ghi lại thời gian trung bình sử dụng ChatGPT mỗi ngày của một nhóm học sinh.",
      "table": [
        [
          "Thời gian (phút)",
          "Tần số"
        ],
        [
          "$[0;5)$",
          "3"
        ],
        [
          "$[5;15)$",
          "11"
        ],
        [
          "$[15;25)$",
          "6"
        ],
        [
          "$[25;30)$",
          "15"
        ],
        [
          "$[30;35)$",
          "5"
        ]
      ],
      "prompt": "Tính tứ phân vị thứ nhất của mẫu số liệu ghép nhóm theo phút, làm tròn đến hàng phần mười.",
      "options": [
        "$11{,}4$",
        "$11{,}3$",
        "$11{,}2$",
        "$11{,}1$"
      ],
      "answer": "A",
      "explanation": "Tổng tần số bằng 40. Vị trí $40/4=10$ nằm trong nhóm $[5;15)$. Nội suy được $Q_1=5+\\frac{10-3}{11}\\cdot10\\approx11{,}4$ phút."
    },
    {
      "type": "choice",
      "context": "Bảng ghi lại thời gian trung bình sử dụng ChatGPT mỗi ngày của một nhóm học sinh.",
      "table": [
        [
          "Thời gian (phút)",
          "Tần số"
        ],
        [
          "$[0;5)$",
          "3"
        ],
        [
          "$[5;15)$",
          "11"
        ],
        [
          "$[15;25)$",
          "6"
        ],
        [
          "$[25;30)$",
          "15"
        ],
        [
          "$[30;35)$",
          "5"
        ]
      ],
      "prompt": "Chọn ngẫu nhiên một học sinh trong nhóm. Tính xác suất thời gian trung bình bạn đó sử dụng ChatGPT mỗi ngày lớn hơn hoặc bằng 25 phút, làm tròn đến hàng phần trăm.",
      "options": [
        "$0{,}50$",
        "$0{,}38$",
        "$0{,}37$",
        "$0{,}51$"
      ],
      "answer": "A",
      "explanation": "Hai nhóm từ 25 phút trở lên có $15+5=20$ học sinh trong tổng số 40 học sinh. Xác suất cần tìm là $20/40=0{,}50$."
    },
    {
      "type": "choice",
      "context": "Bảng ghi lại thời gian trung bình sử dụng ChatGPT mỗi ngày của một nhóm học sinh.",
      "table": [
        [
          "Thời gian (phút)",
          "Tần số"
        ],
        [
          "$[0;5)$",
          "3"
        ],
        [
          "$[5;15)$",
          "11"
        ],
        [
          "$[15;25)$",
          "6"
        ],
        [
          "$[25;30)$",
          "15"
        ],
        [
          "$[30;35)$",
          "5"
        ]
      ],
      "prompt": "Do sai sót khi nhập dữ liệu, mọi mốc thời gian trong bảng đều thấp hơn thực tế 5 phút. Gọi $s_1,s_2$ lần lượt là độ lệch chuẩn của mẫu số liệu trước và sau khi sửa. Chọn khẳng định đúng.",
      "options": [
        "$s_1=s_2$",
        "$s_1>s_2$",
        "$s_1<s_2$",
        "$s_1=s_2-5$"
      ],
      "answer": "A",
      "explanation": "Khi cộng 5 vào mọi giá trị đại diện, số trung bình cũng tăng 5. Các độ lệch so với trung bình không đổi, nên phương sai và độ lệch chuẩn giữ nguyên."
    },
    {
      "type": "match",
      "figure": "d19q16",
      "imageAlt": "Trên đoạn từ −2 đến 4, hàm tăng từ −1 lên 6 tại −1, giảm đến −26 tại 3 rồi tăng đến −19 tại 4.",
      "prompt": "Hàm số $y=f(x)$ xác định và có bảng biến thiên trên $[-2;4]$ như hình. Ghép mỗi đại lượng với kết quả thích hợp.",
      "items": [
        "Hoành độ điểm cực đại của hàm số",
        "Hoành độ điểm cực tiểu của hàm số",
        "Giá trị cực đại của hàm số",
        "Giá trị cực tiểu của hàm số"
      ],
      "options": [
        "$3$",
        "$-26$",
        "$-1$",
        "$-2$",
        "$6$",
        "$-19$"
      ],
      "answer": [
        "C",
        "A",
        "E",
        "B"
      ],
      "explanation": "Tại $x=-1$, đạo hàm đổi dấu từ dương sang âm, cho giá trị cực đại $f(-1)=6$. Tại $x=3$, đạo hàm đổi dấu từ âm sang dương, cho giá trị cực tiểu $f(3)=-26$."
    },
    {
      "type": "match",
      "prompt": "Cho hình chóp $S.ABCD$ có đáy là hình chữ nhật, $AB=a$, $AD=a\\sqrt3$, $SA\\perp(ABCD)$ và $SA=2a\\sqrt3$. Ghép từng biểu thức với giá trị tương ứng.",
      "items": [
        "Tang của góc giữa $CD$ và $SB$",
        "Tang của góc giữa $SC$ và $(ABCD)$",
        "Tang của góc nhị diện $[S,CD,A]$",
        "Tang của góc nhị diện $[C,SA,D]$"
      ],
      "options": [
        "$\\dfrac12$",
        "$\\dfrac{\\sqrt3}3$",
        "$1$",
        "$\\sqrt3$",
        "$2\\sqrt3$",
        "$2$"
      ],
      "answer": [
        "E",
        "D",
        "F",
        "B"
      ],
      "explanation": "Vì $CD\\parallel AB$, tang góc thứ nhất bằng $SA/AB=2\\sqrt3$. Hình chiếu của $SC$ là $AC$ có độ dài $2a$, cho tang bằng $SA/AC=\\sqrt3$. Hai góc phẳng nhị diện lần lượt là $SDA$ và $CAD$, có tang là $SA/AD=2$ và $CD/AD=\\sqrt3/3$."
    },
    {
      "type": "match",
      "figure": "d19q18",
      "imageAlt": "Hai tấm pin năng lượng mặt trời nằm trên hai mặt phẳng song song, cùng nghiêng so với mặt đất.",
      "prompt": "Trên một cánh đồng điện mặt trời có hệ tọa độ $Oxyz$, hai tấm pin nằm trong hai mặt phẳng $(P)\\colon2x+2z+1=0$ và $(P')\\colon x+z+7=0$. Mặt đất có phương trình $(Q)\\colon z=0$. Ghép mỗi đại lượng với giá trị tương ứng.",
      "items": [
        "Khoảng cách từ $O$ đến $(P)$",
        "Khoảng cách giữa $(P)$ và $(P')$",
        "Góc giữa $(P)$ và $(P')$ tính bằng độ",
        "Côsin của góc giữa mỗi mặt phẳng chứa tấm pin và mặt đất $(Q)$"
      ],
      "options": [
        "$0$",
        "$\\dfrac1{2\\sqrt2}$",
        "$\\dfrac1{3\\sqrt2}$",
        "$\\dfrac{\\sqrt2}2$",
        "$\\dfrac{13\\sqrt2}4$",
        "$\\dfrac12$"
      ],
      "answer": [
        "B",
        "E",
        "A",
        "D"
      ],
      "explanation": "Viết lại $(P)\\colon x+z+1/2=0$. Hai mặt phẳng có cùng pháp tuyến $(1;0;1)$ nên song song và góc giữa chúng bằng 0. Hai khoảng cách lần lượt là $1/(2\\sqrt2)$ và $(7-1/2)/\\sqrt2=13\\sqrt2/4$. Pháp tuyến của mặt đất là $(0;0;1)$, nên côsin cần tìm là $1/\\sqrt2=\\sqrt2/2$."
    },
    {
      "type": "match",
      "prompt": "Cho hình chóp $S.ABC$ có $(SAB)\\perp(ABC)$, tam giác $SAB$ đều cạnh $2a$, tam giác $ABC$ vuông tại $C$ và $AC=a\\sqrt3$. Gọi $H$ là trung điểm của $AB$. Ghép mỗi đại lượng với giá trị tương ứng.",
      "items": [
        "$SH$",
        "$d(H,(SAC))$",
        "$d(C,(SAB))$",
        "Thể tích khối chóp $S.ABC$"
      ],
      "options": [
        "$\\dfrac{a^2}2$",
        "$a\\sqrt3$",
        "$\\dfrac{a\\sqrt3}2$",
        "$\\dfrac{a^3}2$",
        "$\\dfrac{a\\sqrt{39}}{13}$",
        "$\\dfrac{a\\sqrt3}4$"
      ],
      "answer": [
        "B",
        "E",
        "C",
        "D"
      ],
      "explanation": "Tam giác đều cho $SH=a\\sqrt3$ và $SH$ vuông góc với đáy. Ta có $BC=a$, nên $d(C,(SAB))=AC\\cdot BC/AB=a\\sqrt3/2$ và $V=SH\\cdot AC\\cdot BC/6=a^3/2$.\nGọi $K$ là hình chiếu của $H$ lên $AC$, khi đó $HK=BC/2=a/2$. Mặt phẳng $(SHK)$ vuông góc với $AC$ nên khoảng cách từ $H$ đến $(SAC)$ là đường cao từ $H$ xuống $SK$, bằng $SH\\cdot HK/SK=a\\sqrt{39}/13$."
    },
    {
      "type": "match",
      "prompt": "Cho hàm số $y=x^3-3x^2+2$ có đồ thị $(C)$. Ghép từng yêu cầu với kết quả đúng.",
      "items": [
        "Khoảng cách giữa hai điểm cực trị của $(C)$",
        "Khoảng cách từ $O$ đến đường thẳng qua hai điểm cực trị",
        "Giá trị $k$ để phương trình $-\\lvert x\\rvert^3+3x^2+k=0$ có 3 nghiệm phân biệt",
        "Số giá trị nguyên của $k$ để phương trình $-\\lvert x\\rvert^3+3x^2+k=0$ có 4 nghiệm phân biệt"
      ],
      "options": [
        "$3$",
        "$\\dfrac2{\\sqrt5}$",
        "$\\dfrac3{\\sqrt5}$",
        "$0$",
        "$2\\sqrt5$",
        "$3\\sqrt5$"
      ],
      "answer": [
        "E",
        "B",
        "D",
        "A"
      ],
      "explanation": "Từ $y'=3x(x-2)$, hai điểm cực trị là $(0;2)$ và $(2;-2)$, cách nhau $2\\sqrt5$. Đường thẳng qua chúng là $2x+y-2=0$, cách $O$ một đoạn $2/\\sqrt5$.\nĐặt $t=\\lvert x\\rvert\\ge0$. Hàm $t^3-3t^2$ giảm từ 0 đến $-4$ trên $[0;2]$ rồi tăng đến $+\\infty$. Với $k=0$ có $t=0,3$, cho ba nghiệm $x$. Với $-4<k<0$ có hai nghiệm $t$ dương, cho bốn nghiệm $x$. Có 3 số nguyên như vậy."
    },
    {
      "type": "short",
      "prompt": "Cho hình chóp tứ giác đều $S.ABCD$ có cạnh đáy bằng 2 và cạnh bên bằng $2\\sqrt2$. Tính khoảng cách giữa hai đường thẳng $AB$ và $SD$, làm tròn đến hàng phần mười.",
      "answer": "1,9",
      "explanation": "Đặt $A(-1;-1;0)$, $B(1;-1;0)$, $D(-1;1;0)$, $S(0;0;\\sqrt6)$ vì chiều cao bằng $\\sqrt{8-2}=\\sqrt6$. Mặt phẳng qua $SD$ song song với $AB$ có phương trình $\\sqrt6y+z-\\sqrt6=0$. Khoảng cách từ $A$ đến mặt phẳng này bằng $2\\sqrt6/\\sqrt7\\approx1{,}852$, nên kết quả là $1{,}9$."
    },
    {
      "type": "short",
      "prompt": "Trong hệ tọa độ $Oxyz$ có đơn vị kilômét, mặt phẳng $(Oxy)$ trùng với mặt sân bay. Một máy bay bay theo đường thẳng từ $A(5;0;5)$ qua $B(10;10;3)$, hạ cánh tại $M(a;b;0)$. Tính $a+b$ dưới dạng số thập phân.",
      "answer": "42,5",
      "explanation": "Đường bay có phương trình tham số $(5+5t;10t;5-2t)$. Tại mặt sân bay, $5-2t=0$ cho $t=2{,}5$. Vậy $M(17{,}5;25;0)$ và $a+b=42{,}5$."
    },
    {
      "type": "short",
      "figure": "d19q23",
      "imageAlt": "Cổng parabol có hai chân A và B. Hình chữ nhật MNPQ nằm bên trong với M, N trên parabol và Q, P nằm trên AB.",
      "prompt": "Một cổng có dạng parabol, khoảng cách giữa hai chân cổng là $AB=8$ m. Tấm phông hình chữ nhật $MNPQ$ có $M,N$ trên parabol, $P,Q$ trên mặt đất, $MN=4$ m và $MQ=6$ m. Tính diện tích phần trong cổng nằm ngoài tấm phông để trang trí hoa, theo m², làm tròn đến hàng phần mười.",
      "answer": "18,7",
      "explanation": "Đặt gốc tọa độ tại trung điểm $AB$. Parabol có hai nghiệm $-4,4$ và đi qua $(2;6)$, nên phương trình là $y=8-x^2/2$. Diện tích cần tìm bằng $\\int_{-4}^4(8-x^2/2)\\,dx-4\\cdot6=128/3-24=56/3\\approx18{,}7$ m²."
    },
    {
      "type": "short",
      "prompt": "Nhà máy $A$ cung cấp cho nhà máy $B$ tối đa 100 tấn sản phẩm mỗi tháng. Với đơn hàng $x$ tấn, giá bán mỗi tấn là $P(x)=45-0{,}001x^2$ triệu đồng và tổng chi phí là $C(x)=100+30x$ triệu đồng. Nhà máy $A$ nên bán bao nhiêu tấn mỗi tháng để lợi nhuận lớn nhất? Làm tròn đến hàng phần mười.",
      "answer": "70,7",
      "explanation": "Lợi nhuận là $L(x)=xP(x)-C(x)=15x-0{,}001x^3-100$. Đạo hàm $15-0{,}003x^2$ đổi dấu từ dương sang âm tại $x=\\sqrt{5000}$ trên $[0;100]$. Do đó sản lượng tối ưu gần bằng $70{,}7$ tấn."
    },
    {
      "type": "short",
      "prompt": "Một căn bệnh có tỉ lệ mắc trong dân số là 1%. Một phương pháp xét nghiệm cho kết quả dương tính ở 99% số người mắc bệnh và âm tính ở 99% số người không mắc bệnh. Một người được chọn ngẫu nhiên có kết quả dương tính. Tính xác suất người đó thực sự mắc bệnh. Nhập xác suất dưới dạng số từ 0 đến 1.",
      "answer": "0,5",
      "explanation": "Trong mô hình của đề, xác suất vừa mắc bệnh vừa dương tính là $0{,}01\\cdot0{,}99=0{,}0099$. Xác suất không mắc bệnh nhưng dương tính là $0{,}99\\cdot0{,}01=0{,}0099$. Vì hai giá trị bằng nhau, xác suất có điều kiện cần tìm là $0{,}0099/(2\\cdot0{,}0099)=0{,}5$."
    }
  ]
};

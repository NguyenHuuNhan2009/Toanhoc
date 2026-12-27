// Bản chuyển thể cho Kho đề ThiThử. Xem nguồn và các hiệu đính bên dưới.
window.VSAT_02 = {
  "id": "vsat-lh02",
  "subject": "Toán",
  "duration": 90,
  "title": "Đề luyện V-SAT môn Toán – Đề 02 · Lê Hoàng",
  "source": "LE HOANG EDUCATION · ThS. Phạm Hoàng Điệp",
  "keyNote": "Đã đối chiếu với bảng đáp án cuối tài liệu. Một số đáp án được tính lại và có giải thích sau khi nộp bài.",
  "edits": [
    "Tên đề theo số tệp 02. Bản in ghi “Mã đề thi 1”. Các câu được đánh số liên tục từ 1 đến 25.",
    "Câu 4d được kiểm tra lại bằng cách giải hệ phương trình giao điểm. Câu 8 và 14 nêu rõ cách làm tròn.",
    "Câu 17 làm rõ yêu cầu ở ý 4. Câu 18 thay phương án D cho phù hợp với dữ kiện hình học.",
    "Câu 19 dùng ba giao điểm trên đồ thị đã cho và bỏ mô tả bậc hai không khớp với hình.",
    "Câu 23 yêu cầu nhập phân số chính xác. Câu 24 làm tròn đến phần trăm nguyên."
  ],
  "questions": [
    {
      "type": "tf",
      "prompt": "Xét tính tăng, giảm và tính bị chặn của dãy số $u_n=n^3+2n+1$ với $n\\ge1$.",
      "items": [
        "Dãy số tăng và bị chặn.",
        "Dãy số giảm và bị chặn trên.",
        "Dãy số giảm và bị chặn.",
        "Dãy số tăng và bị chặn dưới."
      ],
      "answer": [
        false,
        false,
        false,
        true
      ],
      "explanation": "Ta có $u_{n+1}-u_n=3n^2+3n+3>0$. Dãy tăng và $u_n\\ge u_1=4$ nhưng $u_n\\to+\\infty$, nên không bị chặn trên."
    },
    {
      "type": "tf",
      "prompt": "Cho đồ thị của hai hàm số $y=x^3+2x^2-x+1$ và $y=x^2-x+3$.",
      "items": [
        "Hai đồ thị đã cho không có điểm chung.",
        "Hai đồ thị cắt nhau tại điểm $(1;3)$.",
        "Tổng tung độ các giao điểm là $3$.",
        "Số giao điểm của hai đồ thị bằng số nghiệm thực phân biệt của phương trình hoành độ giao điểm."
      ],
      "answer": [
        false,
        true,
        true,
        true
      ],
      "explanation": "Phương trình hoành độ giao điểm là $x^3+x^2-2=0$, hay $(x-1)(x^2+2x+2)=0$. Vì $(x+1)^2+1>0$, chỉ có nghiệm $x=1$ ứng với $y=3$. Mỗi nghiệm thực phân biệt cho đúng một giao điểm."
    },
    {
      "type": "tf",
      "prompt": "Một lớp có 50 học sinh, trong đó có 30 nam. Trong số các bạn nam có 60% biết bơi, trong số các bạn nữ có 50% biết bơi. Chọn ngẫu nhiên một học sinh.",
      "items": [
        "Xác suất chọn được học sinh nam bằng $\\dfrac35$.",
        "Biết học sinh được chọn là nam, xác suất bạn ấy biết bơi bằng $\\dfrac35$.",
        "Biết học sinh được chọn biết bơi, xác suất bạn ấy là nam bằng $\\dfrac14$.",
        "Biết học sinh được chọn không biết bơi, xác suất bạn ấy là nam bằng $\\dfrac6{11}$."
      ],
      "answer": [
        true,
        true,
        false,
        true
      ],
      "explanation": "Có 18 nam và 10 nữ biết bơi, còn 12 nam và 10 nữ không biết bơi. Bốn xác suất lần lượt là $30/50=3/5$, $18/30=3/5$, $18/28=9/14$ và $12/22=6/11$."
    },
    {
      "type": "tf",
      "prompt": "Trong không gian $Oxyz$, cho đường thẳng $d\\colon\\dfrac{x+4}{3}=\\dfrac{y-5}{-4}=\\dfrac{z+2}{1}$.",
      "items": [
        "Điểm $A(3;-4;1)$ thuộc $d$.",
        "Một vectơ chỉ phương của $d$ là $\\vec u=(-6;8;-2)$.",
        "Đường thẳng $d$ song song với đường thẳng $\\Delta\\colon\\begin{cases}x=-4+3s\\\\y=5-4s\\\\z=-2+s\\end{cases}$.",
        "Đường thẳng $\\dfrac{x+4}3=\\dfrac{y+1}{-4}=\\dfrac{z+1}1$ song song với $d$ và cắt cả hai đường $d_1\\colon\\dfrac{x-1}3=\\dfrac{y+1}1=\\dfrac{z-2}2$ và $d_2\\colon\\dfrac{x+2}2=\\dfrac{y-3}4=\\dfrac{z-1}1$."
      ],
      "answer": [
        false,
        true,
        false,
        false
      ],
      "explanation": "a) Thay $A$ vào ba phân thức được $7/3,9/4,3$, không bằng nhau.\nb) $\\vec u=-2(3;-4;1)$.\nc) Phương trình tham số đã cho biểu diễn chính $d$ nên hai đường trùng nhau.\nd) Gọi tham số của đường đề xuất là $s$ và của $d_2$ là $t$. So sánh $x,z$ cho $s=-2,t=-4$. Hai tung độ khi ấy là $7$ và $-13$, nên hai đường không cắt nhau. Bảng in sẵn đã ghi nhầm ý này."
    },
    {
      "type": "tf",
      "prompt": "Một hộp có 6 quả cầu đỏ, 5 quả cầu xanh và 4 quả cầu vàng. Các quả cầu phân biệt. Lấy ngẫu nhiên đồng thời 5 quả cầu.",
      "items": [
        "Số phần tử của không gian mẫu là $3003$.",
        "Xác suất cả 5 quả cầu đều đỏ là $\\dfrac2{1001}$.",
        "Xác suất trong 5 quả có đúng 2 quả vàng là $\\dfrac{25}{91}$.",
        "Xác suất lấy được đủ cả 3 màu là $\\dfrac{40}{143}$."
      ],
      "answer": [
        true,
        true,
        false,
        false
      ],
      "explanation": "a, b) Có $\\binom{15}{5}=3003$ cách chọn, trong đó $\\binom65=6$ cách chọn toàn đỏ, nên xác suất bằng $2/1001$.\nc) Có $\\binom42\\binom{11}{3}=990$ cách, xác suất bằng $30/91$.\nd) Dùng nguyên lí bù trừ, số cách đủ cả ba màu là $3003-\\binom95-\\binom{10}5-\\binom{11}5+\\binom65+\\binom55=2170$. Xác suất là $2170/3003$."
    },
    {
      "type": "tf",
      "prompt": "Hàm số $F(x)$ là một nguyên hàm của $f(x)=3x^2+2$ trên $\\mathbb R$.",
      "items": [
        "$F'(1)=6$.",
        "$F(x)+2$ là một nguyên hàm của $f(x)$.",
        "Mọi nguyên hàm của $f(x)$ có dạng $F(x)+C$ với $C$ là hằng số thực.",
        "Nếu $F(\\sqrt2)-F(1)=m\\sqrt2+n$ với $m,n$ nguyên thì $m+n=1$."
      ],
      "answer": [
        false,
        true,
        true,
        true
      ],
      "explanation": "Vì $F'=f$ nên $F'(1)=5$. Hai nguyên hàm bất kì trên $\\mathbb R$ sai khác nhau một hằng số. Với $F(x)=x^3+2x+C_0$, ta có $F(\\sqrt2)-F(1)=4\\sqrt2-3$, suy ra $m+n=4-3=1$."
    },
    {
      "type": "tf",
      "prompt": "Trong không gian $Oxyz$, cho mặt cầu $(S)\\colon x^2+y^2+z^2-4x-4y-4z=0$ và điểm $A(4;4;0)$. Gọi $B\\in(S)$ sao cho tam giác $OAB$ đều.",
      "items": [
        "Mặt cầu có tâm $I(2;2;2)$ và bán kính $R=2$.",
        "Điểm $A$ nằm ngoài mặt cầu.",
        "Điểm $O$ nằm trên mặt cầu.",
        "Mặt phẳng $(OAB)$ có phương trình $x-y+z=0$ hoặc $x-y-z=0$."
      ],
      "answer": [
        false,
        false,
        true,
        true
      ],
      "explanation": "Ta có $(x-2)^2+(y-2)^2+(z-2)^2=12$, nên $R=2\\sqrt3$. Cả $O$ và $A$ đều thỏa phương trình mặt cầu. Viết $B(x;y;z)$, điều kiện $OB^2=AB^2=32$ cho $x+y=4$. Vì $B\\in(S)$ nên $z=4$, rồi $x^2+y^2=16$. Vậy $B(4;0;4)$ hoặc $B(0;4;4)$, cho hai mặt phẳng ở ý d."
    },
    {
      "type": "tf",
      "prompt": "Trong một mô hình toán học về độ chính xác của bộ xét nghiệm COVID-19, tỉ lệ chính xác sau $n$ lần thử và điều chỉnh là $S(n)=\\dfrac{1}{1+2020\\cdot10^{-0{,}01n}}$.",
      "items": [
        "Độ chính xác sau 250 lần thử là 13,5% khi làm tròn đến một chữ số thập phân.",
        "Để độ chính xác vượt 90%, số lần thử ít nhất là 425.",
        "Nếu mỗi lần thử và điều chỉnh tốn 100 000 đồng thì chi phí thấp nhất để đạt ít nhất 90% là 42 500 000 đồng.",
        "Theo công thức, tỉ lệ chính xác tăng dần theo số lần thử."
      ],
      "answer": [
        true,
        false,
        false,
        true
      ],
      "explanation": "Ta có $S(250)\\approx0{,}13536$. Điều kiện $S(n)>0{,}9$ tương đương $10^{0{,}01n}>18180$, tức $n>100\\log_{10}18180\\approx425{,}96$. Cần ít nhất 426 lần, với chi phí 42 600 000 đồng. Khi $n$ tăng, mẫu số dương giảm nên $S(n)$ tăng."
    },
    {
      "type": "tf",
      "prompt": "Trong một bài toán về kiểm tra bệnh bò điên ở Hà Lan, tỉ lệ bò mắc bệnh là 1,3 trên 100 000. Xác suất xét nghiệm dương tính là 70% nếu bò mắc bệnh và 10% nếu bò không mắc bệnh. Gọi $X$ là biến cố một con bò mắc bệnh, $Y$ là biến cố con bò đó xét nghiệm dương tính.",
      "items": [
        "$P(X)=13\\cdot10^{-6}$.",
        "$P(Y\\mid X)=0{,}07$.",
        "$P(Y\\mid\\overline X)=0{,}1$.",
        "$P(Y\\cap X)=91\\cdot10^{-8}$."
      ],
      "answer": [
        true,
        false,
        true,
        false
      ],
      "explanation": "Theo dữ kiện, $P(X)=1{,}3/100000=13\\cdot10^{-6}$, $P(Y\\mid X)=0{,}7$ và $P(Y\\mid\\overline X)=0{,}1$. Do đó $P(Y\\cap X)=0{,}7\\cdot13\\cdot10^{-6}=91\\cdot10^{-7}$."
    },
    {
      "type": "choice",
      "prompt": "Một ô tô đang chạy đều với vận tốc 16 m/s thì gặp chướng ngại vật và phanh. Sau đó xe chậm dần đều với vận tốc $v(t)=-2t+16$ (m/s), trong đó $t$ tính bằng giây kể từ lúc đạp phanh. Quãng đường xe đi trong 10 giây cuối trước khi dừng hẳn là bao nhiêu?",
      "options": [
        "60 m",
        "64 m",
        "160 m",
        "96 m"
      ],
      "answer": "D",
      "explanation": "Xe phanh trong $16/2=8$ giây. Trong 10 giây cuối có 2 giây chạy đều và 8 giây giảm tốc. Quãng đường là $2\\cdot16+\\int_0^8(16-2t)\\,dt=32+64=96$ m."
    },
    {
      "type": "choice",
      "prompt": "Một ô tô chạy với vận tốc 20 m/s thì người lái phát hiện hàng rào phía trước, cách đầu xe 45 m. Người lái đạp phanh ngay. Vận tốc sau khi phanh là $v(t)=-5t+20$ (m/s), với $t$ tính bằng giây. Khi dừng hẳn, đầu xe còn cách hàng rào bao nhiêu mét?",
      "options": [
        "5 m",
        "6 m",
        "4 m",
        "3 m"
      ],
      "answer": "A",
      "explanation": "Xe dừng sau 4 giây, đi thêm $\\int_0^4(20-5t)\\,dt=40$ m. Khoảng cách còn lại là $45-40=5$ m."
    },
    {
      "type": "choice",
      "prompt": "Một ô tô đang chạy đều với vận tốc 15 m/s thì gặp chướng ngại vật. Người lái phanh gấp, xe chậm dần đều với gia tốc $-a$ (m/s²), $a>0$. Xe đi thêm 20 m rồi dừng hẳn. Giá trị $a$ thuộc khoảng nào?",
      "options": [
        "$(3;4)$",
        "$(4;5)$",
        "$(5;6)$",
        "$(6;7)$"
      ],
      "answer": "C",
      "explanation": "Theo hệ thức $v^2-v_0^2=2(-a)s$, ta có $0-15^2=-40a$. Suy ra $a=5{,}625\\in(5;6)$."
    },
    {
      "type": "choice",
      "prompt": "Tính độ lệch chuẩn của mẫu số liệu $\\{1;2;3;4;5;6;7;8;9\\}$, làm tròn đến hàng phần trăm.",
      "options": [
        "$2{,}45$",
        "$2{,}58$",
        "$6{,}67$",
        "$6{,}03$"
      ],
      "answer": "B",
      "explanation": "Số trung bình là 5. Độ lệch chuẩn là $s=\\sqrt{2(1^2+2^2+3^2+4^2)/9}=\\sqrt{20/3}\\approx2{,}58$."
    },
    {
      "type": "choice",
      "table": [
        [
          "Số tiền (chục nghìn đồng)",
          "Tần số"
        ],
        [
          "$[40;45)$",
          "4"
        ],
        [
          "$[45;50)$",
          "14"
        ],
        [
          "$[50;55)$",
          "8"
        ],
        [
          "$[55;60)$",
          "10"
        ],
        [
          "$[60;65)$",
          "6"
        ],
        [
          "$[65;70)$",
          "2"
        ]
      ],
      "prompt": "Một siêu thị thống kê số tiền 44 khách hàng dùng để mua hàng trong một ngày. Tính phương sai của mẫu số liệu ghép nhóm trong bảng, làm tròn đến hàng phần mười.",
      "options": [
        "$53{,}2$",
        "$46{,}1$",
        "$54$",
        "$11$"
      ],
      "answer": "B",
      "explanation": "Lấy các trung điểm $42{,}5$ đến $67{,}5$, cách nhau 5, làm giá trị đại diện $x_i$. Khi đó $\\bar x=2340/44$ và $s^2=\\frac1{44}\\sum n_ix_i^2-\\bar x^2\\approx46{,}126$. Kết quả làm tròn là $46{,}1$."
    },
    {
      "type": "choice",
      "table": [
        [
          "Điện lượng (nghìn mAh)",
          "Số viên pin"
        ],
        [
          "$[0{,}9;0{,}95)$",
          "10"
        ],
        [
          "$[0{,}95;1{,}0)$",
          "20"
        ],
        [
          "$[1{,}0;1{,}05)$",
          "35"
        ],
        [
          "$[1{,}05;1{,}1)$",
          "15"
        ],
        [
          "$[1{,}1;1{,}15)$",
          "5"
        ]
      ],
      "prompt": "Kiểm tra điện lượng của một số viên pin tiểu, người ta thu được bảng dưới đây. Tìm khoảng tứ phân vị của mẫu số liệu, làm tròn đến hàng phần trăm.",
      "options": [
        "$0{,}68$",
        "$0{,}07$",
        "$0{,}61$",
        "$0{,}81$"
      ],
      "answer": "B",
      "explanation": "Với $n=85$, vị trí hai tứ phân vị là $21{,}25$ và $63{,}75$. Nội suy được $Q_1=0{,}95+\\frac{21{,}25-10}{20}\\cdot0{,}05\\approx0{,}9781$ và $Q_3=1+\\frac{63{,}75-30}{35}\\cdot0{,}05\\approx1{,}0482$. Hiệu làm tròn là $0{,}07$."
    },
    {
      "type": "match",
      "prompt": "Đổi số đo các góc ở cột I sang radian và ghép với giá trị tương ứng ở cột II.",
      "items": [
        "$30^\\circ$",
        "$270^\\circ$",
        "$132^\\circ$",
        "$495^\\circ$"
      ],
      "options": [
        "$\\dfrac{\\pi}6$",
        "$\\dfrac{3\\pi}2$",
        "$\\dfrac{11\\pi}5$",
        "$\\dfrac{11\\pi}{15}$",
        "$\\dfrac{11\\pi}4$",
        "$\\dfrac{13\\pi}4$"
      ],
      "answer": [
        "A",
        "B",
        "D",
        "E"
      ],
      "explanation": "Nhân số đo theo độ với $\\pi/180$ rồi rút gọn. Kết quả lần lượt là $\\pi/6$, $3\\pi/2$, $11\\pi/15$ và $11\\pi/4$ radian."
    },
    {
      "type": "match",
      "prompt": "Cho hai đường thẳng chéo nhau $d_1\\colon\\dfrac{x-1}2=\\dfrac y{-1}=\\dfrac{z+1}1$ và $d_2\\colon\\dfrac x1=\\dfrac{y-1}2=\\dfrac{z-2}{-1}$. Ghép mỗi ý với bộ tọa độ phù hợp.",
      "items": [
        "Một vectơ chỉ phương của $d_1$",
        "Tọa độ một điểm thuộc $d_2$",
        "Một vectơ vuông góc với cả $d_1$ và $d_2$",
        "Một vectơ vuông góc với $d_2$ nhưng không vuông góc với $d_1$"
      ],
      "options": [
        "$(2;-1;1)$",
        "$(-1;3;5)$",
        "$(0;1;1)$",
        "$(2;-1;0)$",
        "$(1;2;-1)$",
        "$(2;5;0)$"
      ],
      "answer": [
        "A",
        "F",
        "B",
        "D"
      ],
      "explanation": "Hai vectơ chỉ phương là $\\vec u_1=(2;-1;1)$ và $\\vec u_2=(1;2;-1)$. Với tham số 2 trên $d_2$ được $(2;5;0)$. Tích có hướng $\\vec u_1\\times\\vec u_2=(-1;3;5)$ vuông góc với cả hai đường. Vectơ $(2;-1;0)$ có tích vô hướng với $\\vec u_2$ bằng 0 và với $\\vec u_1$ bằng 5."
    },
    {
      "type": "match",
      "prompt": "Cho hình chóp $S.ABCD$ có đáy là hình chữ nhật, $AB=a$, $AD=a\\sqrt3$, $SA\\perp(ABCD)$ và $SA=4a$. Ghép mỗi biểu thức với giá trị tương ứng.",
      "items": [
        "Tang của góc giữa $AB$ và $SC$",
        "Tang của góc giữa $SD$ và $(ABCD)$",
        "Côsin của góc nhị diện $[S,CD,A]$",
        "Sin của góc nhị diện $[B,SA,C]$"
      ],
      "options": [
        "$\\sqrt{19}$",
        "$\\dfrac4{\\sqrt3}$",
        "$\\dfrac1{\\sqrt{19}}$",
        "$\\dfrac{\\sqrt3}2$",
        "$\\dfrac{\\sqrt{57}}{19}$",
        "$2$"
      ],
      "answer": [
        "A",
        "B",
        "E",
        "D"
      ],
      "explanation": "1) $CD\\parallel AB$ và $SD\\perp CD$ nên tang bằng $SD/CD=\\sqrt{19}$.\n2) Hình chiếu của $SD$ là $AD$, nên tang bằng $SA/AD=4/\\sqrt3$.\n3) Góc phẳng là $SDA$, có côsin $AD/SD=\\sqrt{57}/19$.\n4) Góc phẳng là $BAC$, có sin $BC/AC=\\sqrt3/2$. Phương án D đã được hiệu đính theo giá trị này."
    },
    {
      "type": "match",
      "figure": "lh2q19",
      "imageAlt": "Đồ thị f′ cắt trục hoành tại −2, −1 và 1. Dấu f′ lần lượt là âm, dương, âm, dương khi đi từ trái sang phải.",
      "prompt": "Đồ thị $y=f'(x)$ cắt trục hoành như hình. Đặt $g(x)=f(-x^2+6x-m)$. Ghép mỗi yêu cầu với kết quả tương ứng.",
      "items": [
        "Số điểm cực trị của $g$ khi $m=2$",
        "Số giá trị nguyên của $m$ để $g$ có đúng 3 điểm cực trị",
        "Số giá trị nguyên của $m$ để $g$ có đúng 5 điểm cực trị",
        "Số giá trị nguyên $m\\in[4;14]$ để $g$ có đúng 7 điểm cực trị"
      ],
      "options": [
        "$2$",
        "$4$",
        "$5$",
        "$7$",
        "$1$",
        "$3$"
      ],
      "answer": [
        "D",
        "E",
        "A",
        "B"
      ],
      "explanation": "Đặt $u=9-m-(x-3)^2$. Ta có $g'=-2(x-3)f'(u)$. Điểm $x=3$ luôn là cực trị, kể cả khi $9-m$ trùng một nghiệm của $f'$. Mỗi mốc trong $-2,-1,1$ nhỏ hơn hẳn $9-m$ cho thêm hai cực trị.\nVới $m=2$ có 7 điểm. Để có 3 điểm cần $-2<9-m\\le-1$, tức $m=10$ khi $m$ nguyên. Để có 5 điểm cần $-1<9-m\\le1$, tức $m=8,9$. Để có 7 điểm cần $m<8$, nên trong $[4;14]$ có 4 số nguyên phù hợp."
    },
    {
      "type": "match",
      "prompt": "Cho hàm số $y=\\left|3x^4-4x^3-12x^2+m\\right|$. Ghép mỗi yêu cầu với kết quả tương ứng.",
      "items": [
        "Số điểm cực trị khi $m=1$",
        "Số giá trị nguyên của $m$ để hàm số có 7 điểm cực trị",
        "Số giá trị nguyên dương của $m$ để hàm số có 5 điểm cực trị",
        "Số giá trị nguyên $m\\in[-50;50]$ để hàm số có 3 điểm cực trị"
      ],
      "options": [
        "$4$",
        "$27$",
        "$35$",
        "$7$",
        "$5$",
        "$19$"
      ],
      "answer": [
        "D",
        "A",
        "B",
        "F"
      ],
      "explanation": "Đặt $h(x)=3x^4-4x^3-12x^2+m$. Ta có $h'=12x(x+1)(x-2)$, các giá trị cực trị tương ứng tại $-1,0,2$ là $m-5,m,m-32$. Khi lấy trị tuyệt đối, ba điểm cực trị vẫn còn và mỗi nghiệm đổi dấu của $h$ cho thêm một cực tiểu.\nCó 7 điểm khi $0<m<5$ nên $m=1$ cho 7 điểm và có 4 giá trị nguyên như vậy. Với $m>0$, có 5 điểm khi $5\\le m<32$, được 27 số nguyên. Có 3 điểm khi $m\\ge32$, nên từ 32 đến 50 có 19 số nguyên."
    },
    {
      "type": "short",
      "prompt": "Biết họ nguyên hàm của hàm số $f(x)=2x(1+3x^3)$ là $F(x)=ax^5+bx^2+C$. Tính $a+b$.",
      "answer": "2,2",
      "explanation": "Vì $f(x)=2x+6x^4$ nên $F(x)=\\frac65x^5+x^2+C$. Suy ra $a+b=6/5+1=2{,}2$."
    },
    {
      "type": "short",
      "prompt": "Cho $x,y>0$ thỏa mãn $\\log_2^2(xy)=\\log_2\\left(\\dfrac{x}4\\right)\\log_2(4y)$. Tính $P=\\log_3(x+4y+4)+\\log_2(x-4y-1)$.",
      "answer": "3",
      "explanation": "Đặt $a=\\log_2(x/4)$, $b=\\log_2(4y)$. Khi đó $(a+b)^2=ab$, tương đương $(a+b/2)^2+3b^2/4=0$. Do đó $a=b=0$, tức $x=4$, $y=1/4$. Suy ra $P=\\log_3 9+\\log_2 2=3$."
    },
    {
      "type": "short",
      "figure": "lh2q23",
      "imageAlt": "Đồ thị hàm bậc bốn và đường thẳng cắt nhau tại hoành độ −2, −1, 0, 1. Hai miền từ −2 tới 0 được tô màu.",
      "prompt": "Đồ thị $(C)$ của $y=ax^4+bx^3+cx^2+dx+e$ với $a\\ne0$ và đường thẳng $d\\colon y=mx+n$ cắt nhau tại các điểm có hoành độ $-2,-1,0,1$. Diện tích hình phẳng giới hạn bởi $(C)$, $d$ và hai đường $x=-2$, $x=0$ bằng 1. Tính diện tích giữa hai đồ thị từ $x=0$ đến $x=1$. Nhập kết quả dưới dạng phân số.",
      "answer": "19/30",
      "explanation": "Hiệu hai hàm là $a(x+2)(x+1)x(x-1)$. Một nguyên hàm của tích bốn nhân tử là $H(x)=x^5/5+x^4/2-x^3/3-x^2$.\nTrên hai đoạn $[-2;-1]$ và $[-1;0]$, tổng trị tuyệt đối các hiệu của $H$ là $19/30+11/30=1$. Vậy $\\lvert a\\rvert=1$. Diện tích còn lại là $\\lvert H(1)-H(0)\\rvert=19/30$."
    },
    {
      "type": "short",
      "prompt": "Một nhà đầu tư phân loại dự án thành ba nhóm ít rủi ro, rủi ro trung bình và rủi ro cao, chiếm lần lượt 20%, 45% và 35%. Tỉ lệ dự án thực sự gặp rủi ro trong ba nhóm lần lượt là 5%, 20% và 40%. Biết một dự án đã gặp rủi ro, tính xác suất dự án ấy thuộc nhóm rủi ro cao theo đơn vị phần trăm, làm tròn đến số nguyên gần nhất.",
      "answer": "58",
      "explanation": "Xác suất gặp rủi ro là $0{,}2\\cdot0{,}05+0{,}45\\cdot0{,}2+0{,}35\\cdot0{,}4=0{,}24$. Xác suất cần tìm là $0{,}35\\cdot0{,}4/0{,}24=7/12\\approx58{,}33\\%$. Nhập 58."
    },
    {
      "type": "short",
      "prompt": "Trong không gian $Oxyz$, cho $M(1;1;2)$. Mặt phẳng $(P)$ đi qua $M$, cắt các tia $Ox,Oy,Oz$ lần lượt tại $A,B,C$ khác $O$ sao cho thể tích tứ diện $OABC$ nhỏ nhất. Gọi $\\vec n_P=(1;m;n)$ là một vectơ pháp tuyến của $(P)$. Tính $m^3-2n$.",
      "answer": "0",
      "explanation": "Đặt $OA=a$, $OB=b$, $OC=c$. Vì $M\\in(P)$ nên $1/a+1/b+2/c=1$. Bất đẳng thức trung bình cộng và trung bình nhân cho $2/(abc)\\le1/27$. Thể tích $abc/6$ nhỏ nhất khi $1/a=1/b=2/c=1/3$. Khi đó $(P)$ có phương trình $x+y+z/2=3$. Vậy $m=1$, $n=1/2$ và $m^3-2n=0$."
    }
  ]
};

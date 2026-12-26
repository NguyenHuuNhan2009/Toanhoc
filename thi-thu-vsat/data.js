window.SAMPLE_EXAM = {
  id: 'toan-01',
  title: 'Đề thi thử V-SAT môn Toán – Đề số 1',
  subject: 'Toán',
  duration: 90,
  questions: [
    {
      type: 'tf',
      prompt: 'Cho hàm số $f(x)=x^3-3x+2$.',
      items: [
        "Đạo hàm của hàm số là $f'(x)=3x^2-3$.",
        'Hàm số đồng biến trên khoảng $(-1;1)$.',
        'Giá trị cực tiểu của hàm số bằng $2$.',
        'Đồ thị hàm số đi qua điểm $A(-1;4)$.',
      ],
      answer: [true, false, false, true],
      explanation:
        "Ta có $f'(x)=3x^2-3=3(x-1)(x+1)$. Trên $(-1;1)$, đạo hàm âm nên hàm số nghịch biến. Tại $x=1$, đạo hàm đổi dấu từ âm sang dương nên giá trị cực tiểu là $f(1)=0$. Thay $x=-1$ được $f(-1)=4$.",
    },
    {
      type: 'tf',
      prompt: 'Cho dãy số $(u_n)$ có $u_1=48$ và $u_{n+1}=\\dfrac{u_n}{2}$ với mọi $n\\geq 1$.',
      items: [
        'Dãy số là cấp số nhân có công bội $2$.',
        'Số hạng thứ năm bằng $3$.',
        'Tổng bốn số hạng đầu tiên bằng $90$.',
        'Mọi số hạng của dãy đều lớn hơn $1$.',
      ],
      answer: [false, true, true, false],
      explanation:
        'Mỗi số hạng sau bằng một nửa số hạng trước nên công bội là $1/2$. Năm số hạng đầu là $48, 24, 12, 6, 3$. Tổng bốn số đầu là $48+24+12+6=90$. Số hạng $u_7=3/4$ nhỏ hơn $1$.',
    },
    {
      type: 'tf',
      prompt: 'Trong không gian $Oxyz$, cho hai điểm $A(1;-2;0)$ và $B(3;2;4)$.',
      items: [
        'Độ dài đoạn thẳng $AB$ bằng $6$.',
        'Trung điểm của $AB$ là $I(2;0;2)$.',
        'Đường thẳng $AB$ song song với mặt phẳng $(Oxy)$.',
        'Mặt phẳng trung trực của $AB$ có phương trình $x+2y+2z=6$.',
      ],
      answer: [true, true, false, true],
      explanation:
        'Ta có $\\overrightarrow{AB}=(2;4;4)$ nên $AB=\\sqrt{4+16+16}=6$. Lấy trung bình từng cặp tọa độ được $I(2;0;2)$. Đường thẳng $AB$ cắt $(Oxy)$ tại $A$. Mặt phẳng trung trực đi qua $I$ và có vectơ pháp tuyến $(1;2;2)$ nên có phương trình $(x-2)+2y+2(z-2)=0$.',
    },
    {
      type: 'tf',
      prompt:
        'Một hộp chứa $3$ viên bi đỏ, $2$ viên bi xanh và $1$ viên bi vàng. Các viên bi có cùng kích thước và khối lượng. Lấy ngẫu nhiên cùng lúc hai viên bi.',
      items: [
        'Có $15$ cách chọn hai viên bi nếu phân biệt từng viên.',
        'Xác suất lấy được hai viên bi xanh bằng $2/15$.',
        'Xác suất lấy được hai viên bi cùng màu bằng $1/3$.',
        'Biết rằng không lấy được bi vàng, xác suất lấy được đúng một viên bi đỏ bằng $3/5$.',
      ],
      answer: [true, false, false, true],
      explanation:
        'Có $\\binom{6}{2}=15$ cặp đồng khả năng. Chỉ có một cặp xanh và ba cặp đỏ nên xác suất lấy hai bi xanh là $1/15$, xác suất lấy hai bi cùng màu là $4/15$. Khi loại bi vàng, còn $\\binom{5}{2}=10$ cặp, trong đó $3\\cdot 2=6$ cặp gồm một bi đỏ và một bi xanh.',
    },
    {
      type: 'tf',
      prompt: 'Xét hàm số $g(x)=\\log_2(3-x)$.',
      items: [
        'Tập xác định của hàm số là $(3;+\\infty)$.',
        'Hàm số đồng biến trên tập xác định.',
        'Phương trình $g(x)=1$ có nghiệm duy nhất $x=1$.',
        'Tập nghiệm của bất phương trình $g(x)\\geq -1$ là $(-\\infty;5/2]$.',
      ],
      answer: [false, false, true, true],
      explanation:
        'Điều kiện $3-x>0$ cho $x<3$. Hàm số nghịch biến vì $3-x$ giảm và cơ số $2>1$. Khi $g(x)=1$ ta được $3-x=2$, suy ra $x=1$. Tương tự, $g(x)\\geq -1$ tương đương $3-x\\geq 1/2$, tức $x\\leq 5/2$.',
    },
    {
      type: 'tf',
      prompt: 'Gọi $H$ là hình phẳng giới hạn bởi parabol $y=x^2$ và đường thẳng $y=2x$.',
      items: [
        'Hai giao điểm của hai đường có hoành độ lần lượt là $0$ và $2$.',
        'Trên đoạn $[0;2]$, giá trị lớn nhất của $2x-x^2$ bằng $1$.',
        'Diện tích hình $H$ bằng $8/3$.',
        'Quay hình $H$ quanh trục $Ox$ thu được khối tròn xoay có thể tích $64\\pi/15$.',
      ],
      answer: [true, true, false, true],
      explanation:
        'Giải $x^2=2x$ được $x=0$ hoặc $x=2$. Hiệu $2x-x^2=1-(x-1)^2$ đạt giá trị lớn nhất bằng $1$ tại $x=1$. Diện tích là $\\int_0^2(2x-x^2)\\,dx=4/3$. Thể tích là $\\pi\\int_0^2(4x^2-x^4)\\,dx=64\\pi/15$.',
    },
    {
      type: 'tf',
      prompt: 'Số cuốn sách tám học sinh đã đọc trong một học kỳ lần lượt là $6, 7, 7, 8, 9, 11, 12, 12$.',
      items: [
        'Số trung bình của mẫu số liệu bằng $9$.',
        'Trung vị của mẫu số liệu bằng $9$.',
        'Khoảng tứ phân vị của mẫu số liệu bằng $5$.',
        'Phương sai của mẫu số liệu bằng $5$.',
      ],
      answer: [true, false, false, true],
      explanation:
        'Tổng số sách là $72$ nên số trung bình là $72/8=9$. Trung vị là $(8+9)/2=8{,}5$. Hai tứ phân vị $Q_1=7$ và $Q_3=11{,}5$ cho khoảng tứ phân vị $4{,}5$. Tổng bình phương độ lệch so với $9$ là $40$ nên phương sai bằng $40/8=5$.',
    },
    {
      type: 'tf',
      prompt: 'Cho hình chóp $S.ABCD$ có đáy là hình vuông cạnh $a$, $SA\\perp(ABCD)$ và $SA=a\\sqrt{3}$.',
      items: [
        'Độ dài đoạn thẳng $SB$ bằng $a\\sqrt{5}$.',
        'Đường thẳng $BD$ vuông góc với mặt phẳng $(SAC)$.',
        'Thể tích khối chóp bằng $a^3\\sqrt{3}/3$.',
        'Góc giữa đường thẳng $SC$ và mặt phẳng đáy bằng $60^\\circ$.',
      ],
      answer: [false, true, true, false],
      explanation:
        'Tam giác $SAB$ vuông tại $A$ nên $SB=\\sqrt{3a^2+a^2}=2a$. Do $BD$ vuông góc với cả $AC$ và $SA$, ta có $BD\\perp(SAC)$. Thể tích bằng $a^2\\cdot SA/3=a^3\\sqrt{3}/3$. Góc cần xét là $\\widehat{SCA}$, có tang bằng $SA/AC=\\sqrt{3/2}$, khác $\\tan 60^\\circ=\\sqrt{3}$.',
    },
    {
      type: 'tf',
      prompt:
        'Một cabin đu quay có độ cao so với mặt đất là $h(t)=11-10\\cos\\left(\\dfrac{\\pi t}{15}\\right)$ mét, với $t$ là số giây kể từ lúc bắt đầu quan sát.',
      items: [
        'Độ cao thấp nhất của cabin là $1$ mét.',
        'Chu kỳ của hàm số $h$ là $15$ giây.',
        'Cabin lần đầu đạt độ cao $16$ mét khi $t=10$.',
        'Trong $30$ giây đầu, cabin ở độ cao từ $16$ mét trở lên trong tổng cộng $10$ giây.',
      ],
      answer: [true, false, true, true],
      explanation:
        'Độ cao nhỏ nhất là $11-10=1$ mét và chu kỳ bằng $2\\pi/(\\pi/15)=30$ giây. Điều kiện $h(t)\\geq16$ tương đương $\\cos(\\pi t/15)\\leq-1/2$. Trong chu kỳ đầu, điều này xảy ra từ giây thứ $10$ đến giây thứ $20$, kéo dài $10$ giây.',
    },
    {
      type: 'choice',
      context:
        'Một xe mô hình chuyển động trên đường thẳng với vận tốc $v(t)=12+4t-t^2$ (m/s) trong $6$ giây đầu. Thời gian $t$ tính bằng giây kể từ lúc bắt đầu quan sát.',
      prompt: 'Gia tốc của xe tại thời điểm $t=3$ bằng bao nhiêu?',
      options: ['$-6$ m/s²', '$-2$ m/s²', '$2$ m/s²', '$15$ m/s²'],
      answer: 'B',
      explanation: "Gia tốc là đạo hàm của vận tốc, $a(t)=v'(t)=4-2t$. Do đó $a(3)=4-6=-2$ m/s².",
    },
    {
      type: 'choice',
      context:
        'Một xe mô hình chuyển động trên đường thẳng với vận tốc $v(t)=12+4t-t^2$ (m/s) trong $6$ giây đầu. Thời gian $t$ tính bằng giây kể từ lúc bắt đầu quan sát.',
      prompt: 'Vận tốc lớn nhất của xe trong khoảng thời gian quan sát là bao nhiêu?',
      options: ['$12$ m/s', '$14$ m/s', '$15$ m/s', '$16$ m/s'],
      answer: 'D',
      explanation: 'Viết lại $v(t)=16-(t-2)^2$. Vận tốc đạt giá trị lớn nhất là $16$ m/s tại $t=2$.',
    },
    {
      type: 'choice',
      context:
        'Một xe mô hình chuyển động trên đường thẳng với vận tốc $v(t)=12+4t-t^2$ (m/s) trong $6$ giây đầu. Thời gian $t$ tính bằng giây kể từ lúc bắt đầu quan sát.',
      prompt: 'Trong ba giây cuối của khoảng thời gian quan sát, xe đi được quãng đường bao nhiêu?',
      options: ['$27$ m', '$36$ m', '$45$ m', '$72$ m'],
      answer: 'A',
      explanation:
        'Trên $[3;6]$, vận tốc $v(t)=(6-t)(t+2)$ không âm. Quãng đường bằng $\\int_3^6(12+4t-t^2)\\,dt=[12t+2t^2-t^3/3]_3^6=72-45=27$ m.',
    },
    {
      type: 'choice',
      context:
        'Một câu lạc bộ có $5$ học sinh khối 10, $4$ học sinh khối 11 và $3$ học sinh khối 12. Chọn ngẫu nhiên ba thành viên để lập một đội thi.',
      prompt: 'Có bao nhiêu cách chọn đội thi có đủ cả ba khối?',
      options: ['$12$', '$36$', '$60$', '$220$'],
      answer: 'C',
      explanation:
        'Đội thi cần đúng một học sinh mỗi khối. Áp dụng quy tắc nhân, có $5\\cdot4\\cdot3=60$ cách chọn.',
    },
    {
      type: 'choice',
      context:
        'Một câu lạc bộ có $5$ học sinh khối 10, $4$ học sinh khối 11 và $3$ học sinh khối 12. Chọn ngẫu nhiên ba thành viên để lập một đội thi.',
      prompt: 'Xác suất để đội thi có ít nhất một học sinh khối 12 bằng bao nhiêu?',
      options: ['$\\dfrac{21}{55}$', '$\\dfrac{34}{55}$', '$\\dfrac{1}{4}$', '$\\dfrac{27}{55}$'],
      answer: 'B',
      explanation:
        'Có $\\binom{12}{3}=220$ đội thi, trong đó $\\binom{9}{3}=84$ đội không có học sinh khối 12. Xác suất cần tìm là $1-84/220=34/55$.',
    },
    {
      type: 'choice',
      context:
        'Một câu lạc bộ có $5$ học sinh khối 10, $4$ học sinh khối 11 và $3$ học sinh khối 12. Chọn ngẫu nhiên ba thành viên để lập một đội thi.',
      prompt:
        'Biết cả ba thành viên được chọn đều cùng khối, xác suất để cả ba thuộc khối 10 bằng bao nhiêu?',
      options: ['$\\dfrac{5}{12}$', '$\\dfrac{1}{3}$', '$\\dfrac{5}{11}$', '$\\dfrac{2}{3}$'],
      answer: 'D',
      explanation:
        'Số đội gồm ba học sinh cùng khối là $\\binom{5}{3}+\\binom{4}{3}+\\binom{3}{3}=10+4+1=15$. Trong số đó có $10$ đội thuộc khối 10, nên xác suất bằng $10/15=2/3$.',
    },
    {
      type: 'match',
      prompt: "Ghép mỗi hàm số $f(x)$ với giá trị đạo hàm $f'(1)$ tương ứng.",
      items: ['$f(x)=x^3-4x$', '$f(x)=\\ln(2x+1)$', '$f(x)=xe^{x-1}$', '$f(x)=\\dfrac{x+3}{x+1}$'],
      options: ['$\\dfrac{2}{3}$', '$-\\dfrac{1}{2}$', '$2$', '$-1$', '$\\dfrac{1}{2}$'],
      answer: ['D', 'A', 'C', 'B'],
      explanation:
        'Các đạo hàm lần lượt là $3x^2-4$, $2/(2x+1)$, $(x+1)e^{x-1}$ và $-2/(x+1)^2$. Thay $x=1$ vào từng biểu thức, ta được $-1$, $2/3$, $2$ và $-1/2$.',
    },
    {
      type: 'match',
      prompt: 'Ghép mỗi dãy số $(u_n)$ với giới hạn của nó khi $n\\to +\\infty$.',
      items: [
        '$u_n=\\dfrac{2n+3}{n+1}$',
        '$u_n=\\sqrt{n^2+6n}-n$',
        '$u_n=\\left(\\dfrac{3}{4}\\right)^n$',
        '$u_n=\\dfrac{2^n-3^n}{2^n+3^n}$',
      ],
      options: ['$0$', '$1$', '$-1$', '$3$', '$2$'],
      answer: ['E', 'D', 'A', 'C'],
      explanation:
        'Chia tử và mẫu của phân thức đầu cho $n$ được giới hạn $2$. Nhân liên hợp ở dãy thứ hai được $6/(\\sqrt{1+6/n}+1)\\to3$. Dãy thứ ba tiến về $0$ vì $0<3/4<1$. Ở dãy cuối, chia tử và mẫu cho $3^n$ được giới hạn $-1$.',
    },
    {
      type: 'match',
      prompt:
        'Trong không gian $Oxyz$, cho $\\vec a=(2;-1;2)$ và $\\vec b=(1;2;0)$. Ghép mỗi biểu thức với giá trị của nó.',
      items: ['$\\vec a\\cdot\\vec b$', '$|\\vec a|$', '$|\\vec a-\\vec b|$', '$|2\\vec a+\\vec b|$'],
      options: ['$\\sqrt{14}$', '$0$', '$\\sqrt{5}$', '$\\sqrt{41}$', '$3$'],
      answer: ['B', 'E', 'A', 'D'],
      explanation:
        'Tích vô hướng bằng $2-2+0=0$ và $|\\vec a|=\\sqrt{4+1+4}=3$. Hai vectơ $\\vec a-\\vec b=(1;-3;2)$ và $2\\vec a+\\vec b=(5;0;4)$ có độ dài lần lượt là $\\sqrt{14}$ và $\\sqrt{41}$.',
    },
    {
      type: 'match',
      prompt:
        'Một khoản tiền $100$ triệu đồng được gửi với lãi suất $5\\%$ mỗi năm. Tiền lãi nhập vào vốn cuối mỗi năm. Không có giao dịch nào khác. Ghép mỗi khoản tiền với giá trị tương ứng theo đơn vị triệu đồng.',
      items: [
        'Tiền lãi năm thứ nhất',
        'Tổng tiền gốc và lãi cuối năm thứ hai',
        'Tiền lãi riêng năm thứ hai',
        'Tổng tiền lãi sau ba năm',
      ],
      options: ['$110{,}25$', '$115{,}7625$', '$5$', '$15{,}7625$', '$5{,}25$'],
      answer: ['C', 'A', 'E', 'D'],
      explanation:
        'Sau $n$ năm, số dư là $100(1{,}05)^n$ triệu đồng. Ba số dư lần lượt là $105$, $110{,}25$ và $115{,}7625$. Lãi năm đầu là $5$, lãi năm hai là $110{,}25-105=5{,}25$ và tổng lãi ba năm là $115{,}7625-100=15{,}7625$ triệu đồng.',
    },
    {
      type: 'match',
      prompt: 'Ghép mỗi phương trình với số nghiệm phân biệt của nó trong nửa khoảng $[0;2\\pi)$.',
      items: ['$2\\sin x=3$', '$\\cos x=-1$', '$\\sin(2x)=0$', '$2\\cos^2x+\\cos x-1=0$'],
      options: ['$1$', '$4$', '$2$', '$0$', '$3$'],
      answer: ['D', 'A', 'B', 'E'],
      explanation:
        'Phương trình đầu vô nghiệm vì $|\\sin x|\\leq1$. Phương trình thứ hai có một nghiệm $x=\\pi$. Phương trình thứ ba có bốn nghiệm $x=k\\pi/2$ với $k=0,1,2,3$. Phương trình cuối cho $\\cos x=1/2$ hoặc $\\cos x=-1$, tổng cộng ba nghiệm.',
    },
    {
      type: 'short',
      prompt:
        'Cho $F(x)$ là một nguyên hàm của $f(x)=3x^2-4x+2$ trên $\\mathbb{R}$. Biết $F(1)=4$, hãy tính $F(3)$.',
      answer: '18',
      explanation: 'Ta có $F(x)=x^3-2x^2+2x+C$. Từ $F(1)=1+C=4$ suy ra $C=3$. Do đó $F(3)=27-18+6+3=18$.',
    },
    {
      type: 'short',
      prompt:
        'Từ một tấm bìa hình vuông cạnh $24$ cm, người ta cắt ở bốn góc bốn hình vuông bằng nhau rồi gấp phần còn lại thành một chiếc hộp không nắp. Thể tích lớn nhất của hộp là bao nhiêu cm³?',
      answer: '1024',
      explanation:
        "Gọi $x$ là cạnh hình vuông bị cắt, $0<x<12$. Thể tích là $V(x)=x(24-2x)^2$. Đạo hàm $V'(x)=(24-2x)(24-6x)$ đổi dấu từ dương sang âm tại $x=4$. Thể tích lớn nhất là $4\\cdot16^2=1024$ cm³.",
    },
    {
      type: 'short',
      prompt:
        'Trong không gian $Oxyz$, đường thẳng $d$ đi qua $A(1;1;1)$ và có vectơ chỉ phương $\\vec u=(2;1;2)$. Tính khoảng cách từ điểm $M(2;1;5)$ đến $d$. Làm tròn kết quả đến hàng phần trăm.',
      answer: '2,43',
      explanation:
        'Ta có $\\overrightarrow{AM}=(1;0;4)$, $AM^2=17$, $\\overrightarrow{AM}\\cdot\\vec u=10$ và $|\\vec u|=3$. Độ dài hình chiếu của $AM$ lên $d$ bằng $10/3$. Theo định lý Pythagore, khoảng cách cần tìm là $\\sqrt{17-(10/3)^2}=\\sqrt{53}/3\\approx2{,}43$.',
    },
    {
      type: 'short',
      prompt:
        'Hộp thứ nhất có $2$ bi đỏ và $3$ bi xanh. Hộp thứ hai có $3$ bi đỏ và $1$ bi xanh. Chuyển ngẫu nhiên một viên từ hộp thứ nhất sang hộp thứ hai, rồi rút ngẫu nhiên một viên từ hộp thứ hai. Biết viên rút ra màu đỏ, xác suất viên đã chuyển có màu xanh là bao nhiêu phần trăm? Làm tròn đến số nguyên gần nhất.',
      answer: '53',
      explanation:
        'Xác suất chuyển bi xanh rồi rút bi đỏ là $(3/5)(3/5)=9/25$. Xác suất chuyển bi đỏ rồi rút bi đỏ là $(2/5)(4/5)=8/25$. Khi đã biết viên rút ra màu đỏ, xác suất cần tìm bằng $\\dfrac{9/25}{9/25+8/25}=9/17\\approx52{,}94\\%$, làm tròn được $53\\%$.',
    },
    {
      type: 'short',
      prompt:
        'Có bao nhiêu giá trị nguyên của tham số $m$ để phương trình $4^x-(m+1)2^x+2m-2=0$ có hai nghiệm phân biệt đều thuộc khoảng $(0;4)$?',
      answer: '13',
      explanation:
        'Đặt $t=2^x$. Điều kiện $0<x<4$ tương đương $1<t<16$. Phương trình trở thành $(t-2)(t-m+1)=0$. Để có hai nghiệm phân biệt thỏa mãn, cần $1<m-1<16$ và $m-1\\ne2$. Vậy $m$ nguyên từ $4$ đến $16$, có $13$ giá trị.',
    },
  ],
};

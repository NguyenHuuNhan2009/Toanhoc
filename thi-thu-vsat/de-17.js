// Bản chuyển thể cho Kho đề ThiThử. Xem nguồn và các hiệu đính bên dưới.
window.VSAT_17 = {
  "id": "vsat-17",
  "subject": "Toán",
  "duration": 90,
  "title": "Đề luyện V-SAT môn Toán – Đề 17 · Hàm số",
  "source": "VSAT Số EZ · Đề thi VSAT Toán – Chương Hàm số",
  "edits": [
    "Câu 1a xét tính đồng biến trên từng khoảng riêng biệt. Câu 1d nêu riêng hai giới hạn.",
    "Câu 17 phân biệt phương án ghi tọa độ đỉnh và phương án chỉ ghi giá trị lớn nhất.",
    "Câu 21 và 24 giữ dạng tự luận ngắn. Bạn có thể nhập biểu thức đạo hàm, bất phương trình hoặc khoảng nghiệm theo gợi ý dưới ô nhập."
  ],
  "questions": [
    {
      "type": "tf",
      "prompt": "Cho hàm số $y=x^3-3x+1$ liên tục trên $\\mathbb R$.",
      "items": [
        "Hàm số đồng biến trên từng khoảng $(-\\infty;-1)$ và $(1;+\\infty)$.",
        "Hàm số có cực tiểu tại $x=1$.",
        "Hàm số có hai điểm cực trị.",
        "Khi $x\\to-\\infty$ thì $y\\to-\\infty$, khi $x\\to+\\infty$ thì $y\\to+\\infty$."
      ],
      "answer": [
        true,
        true,
        true,
        true
      ],
      "explanation": "Ta có $y'=3(x-1)(x+1)$. Đạo hàm dương trên từng khoảng ngoài hai nghiệm, âm trên $(-1;1)$. Hàm số đạt cực đại tại $-1$ và cực tiểu tại $1$. Số hạng $x^3$ quyết định giới hạn ở cả hai phía vô cực."
    },
    {
      "type": "tf",
      "prompt": "Cho hàm số $y=\\dfrac{2x-1}{x+1}$.",
      "items": [
        "Đồ thị có tiệm cận đứng $x=-1$.",
        "Đồ thị có tiệm cận ngang $y=2$.",
        "Hàm số xác định với mọi $x\\ne-1$.",
        "Đồ thị cắt trục tung tại $(0;-1)$."
      ],
      "answer": [
        true,
        true,
        true,
        true
      ],
      "explanation": "Viết $y=2-3/(x+1)$. Mẫu chỉ triệt tiêu tại $-1$ và hàm tiến ra vô cực ở hai phía của điểm này. Khi $x\\to\\pm\\infty$, phân thức $3/(x+1)$ tiến về 0. Thay $x=0$ được $y=-1$."
    },
    {
      "type": "tf",
      "prompt": "Cho hàm số $y=-x^4+2x^2$.",
      "items": [
        "Hàm số có 3 điểm cực trị.",
        "Giá trị lớn nhất bằng 1.",
        "Hàm số đồng biến trên $(0;1)$.",
        "Đồ thị nhận trục tung làm trục đối xứng."
      ],
      "answer": [
        true,
        true,
        true,
        true
      ],
      "explanation": "Ta có $y'=4x(1-x^2)$ đổi dấu tại $-1,0,1$ và dương trên $(0;1)$. Mặt khác $y=1-(x^2-1)^2\\le1$, dấu bằng đạt được tại $x=\\pm1$. Đây là hàm chẵn nên đồ thị đối xứng qua trục tung."
    },
    {
      "type": "tf",
      "prompt": "Cho hàm số $y=x^2$.",
      "items": [
        "Đồ thị có tiệm cận ngang $y=0$.",
        "Hàm số đạt giá trị nhỏ nhất tại $x=0$.",
        "Hàm số đồng biến trên $(0;+\\infty)$.",
        "Hàm số có một điểm cực trị."
      ],
      "answer": [
        false,
        true,
        true,
        true
      ],
      "explanation": "Khi $x\\to\\pm\\infty$, $x^2\\to+\\infty$ nên không có tiệm cận ngang. Đạo hàm $2x$ đổi dấu từ âm sang dương tại 0. Đây là điểm cực trị duy nhất, đồng thời là điểm đạt giá trị nhỏ nhất vì $x^2\\ge0$."
    },
    {
      "type": "tf",
      "prompt": "Cho hàm số $y=\\sqrt{x^2+1}$.",
      "items": [
        "Hàm số đồng biến trên $\\mathbb R$.",
        "Giá trị nhỏ nhất của hàm số bằng 1.",
        "Đồ thị có tiệm cận ngang $y=0$.",
        "Đồ thị đối xứng qua trục tung."
      ],
      "answer": [
        false,
        true,
        false,
        true
      ],
      "explanation": "Hàm chẵn có đạo hàm $y'=x/\\sqrt{x^2+1}$, âm khi $x<0$ và dương khi $x>0$. Hàm đạt giá trị nhỏ nhất bằng 1 tại $x=0$. Khi $x\\to\\pm\\infty$ thì $y\\to+\\infty$, nên không có tiệm cận ngang."
    },
    {
      "type": "tf",
      "prompt": "Cho hàm số $y=e^x$.",
      "items": [
        "Hàm số luôn đồng biến trên $\\mathbb R$.",
        "Đồ thị có tiệm cận ngang $y=0$ khi $x\\to-\\infty$.",
        "Đồ thị nhận $(0;1)$ là một điểm cực trị.",
        "Đồ thị đi qua $(0;1)$."
      ],
      "answer": [
        true,
        true,
        false,
        true
      ],
      "explanation": "Vì $y'=e^x>0$, hàm số đồng biến và không có cực trị. Ta có $\\lim_{x\\to-\\infty}e^x=0$ và $e^0=1$."
    },
    {
      "type": "tf",
      "prompt": "Cho hàm số $y=\\ln x$.",
      "items": [
        "Hàm số đồng biến trên $(0;+\\infty)$.",
        "Đồ thị có tiệm cận đứng $x=0$.",
        "Hàm số có giá trị nhỏ nhất bằng $-\\infty$.",
        "Đạo hàm là $y'=1/x$."
      ],
      "answer": [
        true,
        true,
        false,
        true
      ],
      "explanation": "Trên miền xác định $x>0$, đạo hàm $1/x$ luôn dương. Khi $x\\to0^+$ thì $\\ln x\\to-\\infty$, nên $x=0$ là tiệm cận đứng. Hàm không bị chặn dưới và không đạt giá trị nhỏ nhất."
    },
    {
      "type": "tf",
      "prompt": "Cho hàm số $y=\\cos x$.",
      "items": [
        "Hàm số tuần hoàn với chu kì $2\\pi$.",
        "Hàm số đạt giá trị lớn nhất bằng 1.",
        "Hàm số đồng biến trên $(0;\\pi)$.",
        "Hàm số có vô số điểm cực trị."
      ],
      "answer": [
        true,
        true,
        false,
        true
      ],
      "explanation": "Ta có $\\cos(x+2\\pi)=\\cos x$ và $-1\\le\\cos x\\le1$. Đạo hàm $-\\sin x$ âm trên $(0;\\pi)$ nên hàm nghịch biến ở đó. Tại mỗi $x=k\\pi$, $k\\in\\mathbb Z$, đạo hàm đổi dấu nên có vô số điểm cực trị."
    },
    {
      "type": "tf",
      "prompt": "Cho hàm số $y=\\tan x$.",
      "items": [
        "Đồ thị có các tiệm cận đứng $x=\\dfrac\\pi2+k\\pi$, $k\\in\\mathbb Z$.",
        "Hàm số tuần hoàn với chu kì $\\pi$.",
        "Hàm số xác định với mọi $x\\in\\mathbb R$.",
        "Đồ thị cắt trục hoành tại gốc tọa độ."
      ],
      "answer": [
        true,
        true,
        false,
        true
      ],
      "explanation": "Vì $\\tan x=\\sin x/\\cos x$ nên các giá trị $x=\\pi/2+k\\pi$ bị loại khỏi tập xác định và là vị trí tiệm cận đứng. Ta có $\\tan(x+\\pi)=\\tan x$ trên miền xác định và $\\tan0=0$."
    },
    {
      "type": "choice",
      "prompt": "Hàm số $y=x^4-2x^2+3$ đạt giá trị nhỏ nhất bằng bao nhiêu?",
      "options": [
        "$1$",
        "$2$",
        "$3$",
        "$0$"
      ],
      "answer": "B",
      "explanation": "Ta có $y=(x^2-1)^2+2\\ge2$. Dấu bằng xảy ra khi $x=\\pm1$."
    },
    {
      "type": "choice",
      "prompt": "Phương trình $x^3-3x+1=0$ có bao nhiêu nghiệm thực phân biệt?",
      "options": [
        "$1$",
        "$2$",
        "$3$",
        "$0$"
      ],
      "answer": "C",
      "explanation": "Đặt $f(x)=x^3-3x+1$. Ta có $f(-2)=-1$, $f(-1)=3$, $f(1)=-1$ và $f(2)=3$. Hàm liên tục nên có ít nhất một nghiệm trong mỗi khoảng $(-2;-1)$, $(-1;1)$ và $(1;2)$. Một đa thức bậc ba có nhiều nhất ba nghiệm phân biệt."
    },
    {
      "type": "choice",
      "prompt": "Đồ thị $y=\\dfrac{x^2-1}{x-1}$ có bao nhiêu tiệm cận đứng?",
      "options": [
        "$0$",
        "$1$",
        "$2$",
        "$3$"
      ],
      "answer": "A",
      "explanation": "Với $x\\ne1$, ta có $y=x+1$. Tại $x=1$, giới hạn hai phía đều bằng 2. Đồ thị chỉ khuyết điểm $(1;2)$ và không có tiệm cận đứng."
    },
    {
      "type": "choice",
      "prompt": "Hàm số $y=\\ln x-x$ có bao nhiêu điểm cực trị?",
      "options": [
        "$0$",
        "$1$",
        "$2$",
        "$3$"
      ],
      "answer": "B",
      "explanation": "Với $x>0$, $y'=(1-x)/x$ đổi dấu từ dương sang âm đúng một lần tại $x=1$. Hàm có một điểm cực đại."
    },
    {
      "type": "choice",
      "prompt": "Tìm giá trị lớn nhất của $y=-x^2+4x+5$ trên đoạn $[0;5]$.",
      "options": [
        "$9$",
        "$10$",
        "$11$",
        "$12$"
      ],
      "answer": "A",
      "explanation": "Ta có $y=9-(x-2)^2\\le9$. Giá trị 9 đạt được tại $x=2\\in[0;5]$."
    },
    {
      "type": "choice",
      "prompt": "Đồ thị $y=\\cos x$ cắt trục hoành tại bao nhiêu điểm khi $x\\in[0;2\\pi]$?",
      "options": [
        "$1$",
        "$2$",
        "$3$",
        "$4$"
      ],
      "answer": "B",
      "explanation": "Trên đoạn đã cho, phương trình $\\cos x=0$ có hai nghiệm $x=\\pi/2$ và $x=3\\pi/2$."
    },
    {
      "type": "match",
      "prompt": "Cho hàm số $y=x^3-3x$. Ghép mỗi đặc điểm cực trị với đáp án tương ứng.",
      "items": [
        "Hoành độ điểm cực đại",
        "Hoành độ điểm cực tiểu",
        "Giá trị cực đại",
        "Giá trị cực tiểu"
      ],
      "options": [
        "$x=-1$",
        "$x=1$",
        "$y=2$",
        "$y=-2$",
        "Số điểm cực trị bằng 2",
        "Không có"
      ],
      "answer": [
        "A",
        "B",
        "C",
        "D"
      ],
      "explanation": "Vì $y'=3(x-1)(x+1)$ đổi dấu từ dương sang âm tại $-1$ và từ âm sang dương tại $1$, hàm số đạt cực đại tại $x=-1$ và cực tiểu tại $x=1$. Thay vào hàm số được $y(-1)=2$, $y(1)=-2$."
    },
    {
      "type": "match",
      "prompt": "Cho hàm số $y=-x^2+4x+5$. Ghép mỗi ý với đáp án tương ứng. Với tọa độ đỉnh, chọn đáp án có ghi biến $x$ hoặc $y$. Với giá trị lớn nhất, chọn đáp án chỉ ghi số.",
      "items": [
        "Hoành độ đỉnh của parabol",
        "Tung độ đỉnh của parabol",
        "Giá trị lớn nhất của $y$ trên $[0;5]$",
        "Nghiệm dương của $-x^2+4x+5=0$"
      ],
      "options": [
        "$x=2$",
        "$y=9$",
        "$9$",
        "$x=5$",
        "$x=-1$",
        "$x=4$"
      ],
      "answer": [
        "A",
        "B",
        "C",
        "D"
      ],
      "explanation": "Từ $y=9-(x-2)^2$ suy ra đỉnh là $(2;9)$ và giá trị lớn nhất trên đoạn bằng 9. Mặt khác $-x^2+4x+5=(5-x)(x+1)$ nên nghiệm dương là 5."
    },
    {
      "type": "match",
      "prompt": "Cho hàm số $y=\\dfrac{2x^2+1}{x^2+3}$. Ghép mỗi đặc điểm với đáp án tương ứng.",
      "items": [
        "Tiệm cận ngang",
        "Tập xác định",
        "Giá trị nhỏ nhất",
        "Tiệm cận đứng"
      ],
      "options": [
        "$y=2$",
        "$D=\\mathbb R$",
        "$\\dfrac13$",
        "Không có",
        "$y=0$",
        "$y=1$"
      ],
      "answer": [
        "A",
        "B",
        "C",
        "D"
      ],
      "explanation": "Viết $y=2-5/(x^2+3)$. Mẫu luôn dương nên hàm xác định trên $\\mathbb R$ và không có tiệm cận đứng. Khi $x\\to\\pm\\infty$, hàm tiến tới 2. Vì $x^2+3\\ge3$, giá trị nhỏ nhất là $2-5/3=1/3$, đạt tại 0."
    },
    {
      "type": "match",
      "prompt": "Cho hàm số $y=\\ln x$. Ghép mỗi yêu cầu với đáp án thích hợp.",
      "items": [
        "Tập xác định",
        "Tiệm cận đứng",
        "$\\displaystyle\\lim_{x\\to0^+}\\ln x$",
        "Đạo hàm của $\\ln x$"
      ],
      "options": [
        "$(0;+\\infty)$",
        "$x=0$",
        "$-\\infty$",
        "$\\dfrac1x$",
        "$0$",
        "Không có"
      ],
      "answer": [
        "A",
        "B",
        "C",
        "D"
      ],
      "explanation": "Lôgarit tự nhiên xác định khi $x>0$. Vì $\\lim_{x\\to0^+}\\ln x=-\\infty$, đường $x=0$ là tiệm cận đứng. Trên miền xác định, $(\\ln x)'=1/x$."
    },
    {
      "type": "match",
      "prompt": "Cho hàm số $y=\\cos x$. Ghép mỗi đại lượng với giá trị tương ứng.",
      "items": [
        "Chu kì cơ bản",
        "Số giao điểm với trục hoành trên $[0;2\\pi]$",
        "Giá trị của $\\cos0$",
        "Giá trị cực tiểu của $\\cos x$"
      ],
      "options": [
        "$2\\pi$",
        "$2$",
        "$1$",
        "$-1$",
        "$\\pi$",
        "$0$"
      ],
      "answer": [
        "A",
        "B",
        "C",
        "D"
      ],
      "explanation": "Hàm côsin có chu kì cơ bản $2\\pi$ và hai nghiệm $\\pi/2$, $3\\pi/2$ trên đoạn đã cho. Ta có $\\cos0=1$ và giá trị cực tiểu là $-1$ tại $x=\\pi+2k\\pi$ với $k\\in\\mathbb Z$."
    },
    {
      "type": "short",
      "format": "expression",
      "prompt": "Tính đạo hàm của $y=\\dfrac{x^2+1}{x-1}$ với $x\\ne1$. Nhập biểu thức của $y'$ theo $x$.",
      "answer": "(x^2-2x-1)/(x-1)^2",
      "explanation": "Áp dụng quy tắc đạo hàm của thương, $y'=\\dfrac{2x(x-1)-(x^2+1)}{(x-1)^2}=\\dfrac{x^2-2x-1}{(x-1)^2}$. Cũng có thể viết $y'=1-\\dfrac2{(x-1)^2}$."
    },
    {
      "type": "short",
      "prompt": "Tính giá trị lớn nhất của $y=-x^2+4x+5$ trên đoạn $[0;5]$.",
      "answer": "9",
      "explanation": "Vì $y=9-(x-2)^2$ và $2\\in[0;5]$, giá trị lớn nhất của hàm số trên đoạn là 9."
    },
    {
      "type": "short",
      "prompt": "Giải phương trình $e^x=1$. Nhập giá trị của $x$.",
      "answer": "0",
      "explanation": "Ta có $1=e^0$. Hàm mũ cơ số $e$ đồng biến trên $\\mathbb R$ nên $x=0$ là nghiệm duy nhất."
    },
    {
      "type": "short",
      "format": "interval",
      "prompt": "Giải bất phương trình $\\ln x>1$. Nhập điều kiện của $x$ hoặc viết khoảng nghiệm.",
      "answer": "x>e",
      "explanation": "Điều kiện là $x>0$. Hàm $\\ln$ đồng biến trên $(0;+\\infty)$ và $\\ln e=1$. Vì vậy nghiệm là $x>e$, hay $x\\in(e;+\\infty)$."
    },
    {
      "type": "short",
      "prompt": "Tính $\\displaystyle\\lim_{x\\to+\\infty}\\dfrac{2x^2+3}{x^2+1}$.",
      "answer": "2",
      "explanation": "Chia cả tử và mẫu cho $x^2$. Khi $x\\to+\\infty$ thì $\\dfrac{2+3/x^2}{1+1/x^2}\\to2$."
    }
  ]
};

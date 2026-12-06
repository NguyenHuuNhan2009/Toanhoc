import math
R10=math.sqrt(10)
def d(th):
    t=math.radians(th)
    return 140*R10/3*math.cos(t)-40*R10*math.sin(t)+3500/3*math.sin(t)**2-350/3
def dad(th):
    t=math.radians(th); return 140*R10/3*math.cos(t)-40*R10*math.sin(t)
def h(th):
    t=math.radians(th); return 350/3-3500/3*math.sin(t)**2
beta=math.degrees(math.atan(1/3))
lo=math.degrees(math.asin(1/7))-beta
hi=beta+math.degrees(math.asin(11/175))
print('beta',beta,'lo',lo,'hi',hi)
print('table1:',[ (x,round(d(x),4)) for x in range(0,11)])
print('table2:',[ (round(2+0.1*i,1),round(d(2+0.1*i),4)) for i in range(21)])
# min
a,b=0,10
for _ in range(200):
    m1=a+(b-a)/3; m2=b-(b-a)/3
    if d(m1)<d(m2): b=m2
    else: a=m1
print('min',a,d(a),'dad',dad(a),'h',h(a))
print('d0',d(0),dad(0),h(0),'dlo',d(lo),'dhi',d(hi))
print('d8',d(8),dad(8),h(8))

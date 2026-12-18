"""Rebuild checked-in questions using a local Python 3, Java 17+, C17 and C++17 toolchain.
All snippets are fixed expressions authored here. Never supply learner code to this script."""
from pathlib import Path
import random, json, subprocess, sys, os, tempfile, itertools
out=Path(__file__).resolve().parents[1]/'server/questions'
rng=random.Random(915133)
courses=['java','python','c','cpp','dsa']
levels=['Easy','Medium','Hard']
vectors=[(7,2,3),(11,4,2),(9,5,4),(14,3,5),(17,6,3)]
trees=['birch','mango','olive','peach','maple']
def add(topic,prompt,pre,expr,hint):
 for i,(a,b,c) in enumerate(vectors):
  def rep(s):
   for k,v in {'A':a,'B':b,'C':c,'I':i,'N':i+2,'X':trees[i],'Y':trees[(i+1)%5],'K':(i*3+1)%5,'L':i+4,'V':a+b,'P':2**(i+2)}.items():s=s.replace('@'+k,str(v))
   return s
  parts.append((topic,prompt,rep(pre).strip(),rep(expr),rep(hint)))
def java():
 add('Integer arithmetic','What quotient is printed?','int x = @A, y = @B;','x / y','Both operands are integers. Java discards the fractional part.')
 add('Remainders','How many items remain after making full groups?','int items = @V;','items % @C','The remainder after division by @C is the number of ungrouped items.')
 add('Precedence','Evaluate the arithmetic expression.','','@A + @B * @C','Multiply @B by @C before adding @A.')
 add('Strings','Which character is printed?','String word = "@X";','word.charAt(@I)','Java indexes the first character at position 0.')
 add('String operations','Which substring is produced?','String s = "@X-@Y";','s.substring(@I, @I + 3)','The end index is exclusive, so the result has three characters.')
 add('Arrays','What value does the index select?','int[] a = {@A, @B, @C, @V, @L};','a[@K]','The array is zero-indexed. Count @K places from the first element.')
 add('Control flow','Which branch supplies the result?','int x = @A;','x % 2 == 0 ? x / 2 : x + @B','The condition selects division for even values and addition for odd values.')
 add('Loops','What is the accumulated sum?','int s = 0;\nfor (int i = 1; i <= @L; i++) s += i;','s','Add the integers from 1 through @L, including the final iteration.')
 add('Casting','Which integer is printed after narrowing?','double n = @A.75;','(int)n + @C','Casting the positive double to int drops .75 before the addition.')
 add('Math','Find the bounded value.','int n = @A;','Math.min(n + @C, @V)','min selects the smaller of the two evaluated arguments.')
 add('Concatenation','What text is printed?','','@B + @C + ":" + @A','Addition happens first. After the colon is encountered, + concatenates text.')
 add('StringBuilder','What is the final text?','StringBuilder s = new StringBuilder("@X");','s.reverse().append(@B)','Reverse the character order, then append the number.')
 add('Array copies','What does the original array contain at index 0?','int[] a = {@A, @B};\nint[] b = a.clone();\nb[0] += @C;','a[0]','Cloning this primitive array copies its values to a separate array.')
 add('References','How does aliasing affect the first element?','int[] a = {@A, @B};\nint[] b = a;\nb[0] -= @C;','a[0]','Both variables refer to one array. The write through b changes a.')
 add('Loop control','Which sum remains after skipping multiples?','int sum = 0;\nfor (int k = 1; k <= @A; k++) {\n  if (k % @C == 0) continue;\n  sum += k;\n}','sum','Skip each multiple of @C and sum the remaining loop counters.')
 add('Postfix increment','Evaluate the left-to-right expression.','int i = @A;','i++ + ++i','The first operand uses @A. Its increment and the prefix increment both occur before reading the second value.')
 add('Bit operations','What is the masked result?','int n = @V;','(n << 1) & 15','Left shift by one doubles this positive integer. The mask keeps the low four bits.')
 add('Collections','Which element follows indexed removal?','var xs = new ArrayList<>(List.of(@A,@B,@C,@V));\nxs.remove(1);','xs.get(1)','The int argument removes the item at index 1, moving index 2 into its place.')
 add('HashMap','What value is associated with the key?','Map<String,Integer> m = new HashMap<>();\nm.put("@X", @A);\nm.merge("@X", @B, Integer::sum);','m.get("@X")','The key exists, so merge adds the incoming value to its current value.')
 add('Exceptions','What survives the finally block?','int n = @A;\ntry { n += Integer.parseInt("@X"); }\ncatch (NumberFormatException ex) { n -= @B; }\nfinally { n *= @C; }','n','The word is not an integer. The catch subtracts @B, and finally multiplies the result by @C.')
 add('Switch','What value results from fall-through?','int n = @A;\nswitch (n % 3) {\n case 0: n += @C;\n case 1: n += @B; break;\n default: n -= 1;\n}','n','Case 0 also runs case 1 because it has no break. The default only runs for remainder 2.')
 add('String comparison','Which comparison succeeds?','String a = new String("@X");\nString b = new String("@X");','(a == b ? 1 : 0) + (a.equals(b) ? @A : @B)','The objects have distinct identities and equal contents.')
 add('Nested loops','How many inner iterations run?','int total = 0;\nfor (int i = 0; i < @L; i++)\n for (int j = i; j < @L; j++) total++;','total','The loop lengths decrease from @L to 1. Sum these lengths.')
 add('Character codes','How far does the character advance?','char ch = (char)(\'A\' + @B);','ch + @C - \'A\'','Subtraction cancels the code of A, leaving the sum of the two offsets.')
 add('Streams','Which total passes the pipeline?','','java.util.stream.IntStream.range(1,@A)\n .filter(n -> n % 2 == 1)\n .map(n -> n * @C).sum()','range excludes @A. Keep the odd numbers, multiply each by @C, then sum.')
 add('Lambda capture','Evaluate the composed functions.','java.util.function.IntUnaryOperator f = x -> x + @B;\nvar g = f.andThen(x -> x * @C);','g.applyAsInt(@A)','andThen evaluates f first, so add @B before multiplying by @C.')
 add('Virtual methods','Which method runs on the base reference?','class Base { int get(){return @A;} }\nclass Child extends Base { int get(){return super.get() + @B;} }\nBase b = new Child();','b.get()','The runtime object is a Child. Its override adds @B to the result of Base.get.')
 add('Overloads','Which overload is chosen?','class Box { int f(long n){ return @A; }\n int f(Integer n){ return @B; } }','new Box().f(@C)','For an int argument, widening to long is considered before boxing to Integer.')
 add('Signed shifts','Which value is produced by the right shift?','int n = -@A;','n >> 1','Arithmetic right shift preserves the sign and rounds division by 2 toward negative infinity.')
 add('Two-dimensional arrays','What sum do the jagged rows contribute?','int[][] rows = {{@A}, {@B, @C}, {@V, @L, @I}};\nint s = 0;\nfor (var row : rows) s += row[row.length-1];','s','Use the last element of each row, even though their lengths differ.')
 add('Array views','What is printed after updating the list?','Integer[] a = {@A,@B,@C};\nvar l = Arrays.asList(a);\nl.set(0,l.get(1) * @L);','a[0]','Arrays.asList is backed by the supplied object array. set replaces its first element.')
 add('Recursion','Trace the recursive calls.','class Calc { int f(int n){\n return n < 2 ? n : n % 2 + f(n / 2);\n} }','new Calc().f(@V)','Each call counts the low bit then halves the argument, counting one bits.')
 add('Collectors','How many distinct remainders occur?','','Arrays.stream(new int[]{@A,@B,@V,@C,@L})\n .map(v -> v % @N).distinct().count()','Group the five values by their remainder modulo @N and count the different groups.')
 add('Initialization order','What is the final field value?','class Counter { int n = @A;\n { n += @B; }\n Counter(){ n *= @C; } }','new Counter().n','The field and initializer block run in order before the constructor body.')
 add('Short circuit','How many increments reach x?','int x = @A;\nboolean ok = (x % 2 == 0 && ++x > @C) || x++ > 0;','x','When x is even, the prefix increment succeeds and skips the last test. Otherwise the postfix increment runs.')
 add('Priority queues','What is the head after two removals?','var q = new PriorityQueue<Integer>(Comparator.reverseOrder());\nq.addAll(List.of(@B,@A,@L,@V,@C));\nq.poll(); q.poll();','q.peek()','Reverse order makes the largest value the head. Remove the two largest and inspect the next.')
def python():
 add('Arithmetic','What does floor division return?','','@A // @B','Floor division rounds toward negative infinity.')
 add('Remainder','How many items are left?','','@V % @C','Subtract the largest multiple of @C not exceeding @V.')
 add('Powers','Which operator is evaluated first?','','@B + @C ** 2','Exponentiation is evaluated before addition.')
 add('Indexing','Read the element from the end.','a = [@A,@B,@V,@C,@L]','a[-(@I+1)]','Index -1 is the last element. Count left from there.')
 add('Slicing','Which characters remain?','s = "@X@Y"','s[1:8:2]','Select positions 1, 3, 5 and 7. The stop position is excluded.')
 add('String methods','What word does this produce?','s = "  @X  "','s.strip().upper()','strip removes spaces at the ends and upper converts letters to capitals.')
 add('Ranges','Count the generated steps.','','len(range(1, @V, @C))','Start at 1, advance by @C and stop before @V.')
 add('Lists','Read the new final item.','v = [@A,@C]\nv.append(@B)','v[-1]','append adds one object to the end.')
 add('Dictionaries','What does the missing key return?','d = {"@X": @A}','d.get("@Y", @B)','The requested word is missing, so get returns the specified fallback.')
 add('Conditions','Which result is selected?','n = @A','n * 2 if n % 2 else n // 2','A nonzero remainder is truthy. Even numbers use the else expression.')
 add('Sequences','How many characters are produced?','s = "@X" * @N','len(s)','Each copy adds five characters.')
 add('Unpacking','What value is in the first name?','x,y = @A,@B\nx,y = y,x','x','Both right-hand values are evaluated before either name is reassigned.')
 add('List comprehensions','Find the sum of the selected squares.','','sum(x*x for x in range(@L) if x%2)','The odd values below @L are squared and added.')
 add('Truth values','Which operand does or return?','a = []','a or @A and @B','An empty list is falsy. Both integers are truthy, so and returns the last operand.')
 add('Aliasing','What does the original list contain now?','x = [@A,@B]\ny = x\ny[0] += @C','x[0]','Both names refer to one mutable list.')
 add('Sets','Count the distinct union members.','x = {@A,@B,@L}\ny = {@C,@V,@B}','len(x | y)','Count each distinct value once, including any overlap.')
 add('Sorting','Which number is selected?','x = [@A,@B,@C,@L,@V]','sorted(x, reverse=True)[2]','Position 2 is third in descending order, counting duplicates.')
 add('Formatting','Predict the formatted identifier.','n = @A','f"ID-{n:04d}"','Format the decimal number to a minimum width of four using leading zeros.')
 add('Functions','How are omitted arguments filled?','def f(a,b=@B,c=@C):\n    return a + b*c','f(@A,c=@L)','The keyword overrides c. The function uses the default b.')
 add('Extended unpacking','What is the sum of the middle values?','a,*middle,z = range(@L)','sum(middle)','Exclude the first and last terms of the range and sum the rest.')
 add('Zip','What is the sum of paired products?','a = [@A,@B,@C]\nb = [@L,@N]','sum(x*y for x,y in zip(a,b))','zip stops at the shorter list, so there are only two products.')
 add('Loops','What is the value at the break?','x = @A\nwhile x > 0:\n    x -= @C\n    if x <= @B: break','x','Subtract @C until the remaining value is at most @B.')
 add('Division','Predict the quotient for a negative dividend.','','-@A // @C','Round the quotient down, including when the dividend is negative.')
 add('Enumerate','Sum the weighted values.','a = [@A,@C,@B]','sum(i*x for i,x in enumerate(a,2))','The enumeration starts at 2, so the weights are 2, 3 and 4.')
 add('Closures','Which x is read when the functions run?','fs = [lambda: x for x in range(@L)]','sum(f() for f in fs)','The closures share the final loop variable. Multiply the last value by the number of functions.')
 add('Default arguments','How much state persists across calls?','def f(x, a=[]):\n    a.append(x)\n    return sum(a)\nf(@A)','f(@B)','The default list is allocated once for this function definition, so both calls contribute.')
 add('Matrix aliasing','Trace the shared row references.','a = [[0]*3]*@L\na[1][1] = @C','sum(row[1] for row in a)','List repetition copies references to one row. Every row observes the update.')
 add('Iterators','How much of the generator remains?','g = (x*x for x in range(1,@L))\nnext(g)\nnext(g)','sum(g)','The first two squares have already been consumed.')
 add('Slicing','Trace the reverse traversal.','s = "@X@Y"','s[-2:0:-2]','The step is negative. Pick positions 8, 6, 4 and 2.')
 add('Dictionary collisions','What total survives key replacement?','m = {i % @C:i for i in range(@A)}','sum(m.values())','For each remainder only the last corresponding integer survives.')
 add('Recursion','Evaluate the recurrence.','def f(n):\n    return 1 if n < 2 else n*f(n-2)','f(@L)','Multiply every second positive number until the base case.')
 add('Nonlocal state','What is returned by the second call?','def factory():\n    x = @A\n    def inc():\n        nonlocal x\n        x += @C\n        return x\n    return inc\nf = factory()\nf()','f()','The enclosed x persists. Both calls add @C to its initial value.')
 add('Exception flow','What is the returned value?','def f():\n    x = @A\n    try:\n        return x + @C\n    finally:\n        x += @L','f()','The return expression is already evaluated. Rebinding x in finally does not alter that number.')
 add('Bit operations','Count set bits after XOR.','','(@V ^ @C).bit_count()','XOR sets a bit where the input bits differ. Count those differing positions.')
 add('Nested comprehensions','Count pairs satisfying the condition.','','sum(i < j for i in range(@L) for j in range(@N))','True contributes one. For each j, there are j choices of i below it.')
 add('Stable sorting','Determine the second item after a custom sort.','a = [@A,@C,@B,@L,@V]','sorted(a, key=lambda n:n % @C)[1]','Sort by remainder only. Ties retain their original order.')
def c():
 add('Integer division','Find the number of full batches.','int count = @V;','count / @C','Integer division discards the fractional part.')
 add('Remainders','What remains after division?','','@A % @B','Subtract each complete group of @B from @A.')
 add('Precedence','Evaluate the expression.','','@A - @B * @C','Multiplication binds more tightly than subtraction.')
 add('Arrays','Read the selected slot.','int a[] = {@A,@B,@C,@L,@V};','a[@I]','The first slot is at index 0.')
 add('Characters','What digit value is recovered?',"char c = '@N';","c - '0'",'The character codes for decimal digits are contiguous.')
 add('Conditions','Select the smaller operand.','int a = @C, b = @N;','a < b ? a : b','The conditional operator uses its first alternative when a is smaller.')
 add('Assignment','Trace the compound assignment.','int v = @B;\nv += @C * 2;','v','Compute the product first, then add it to v.')
 add('While loops','Count passes through the loop.','int i = @A, n = 0;\nwhile (i > 0) { i -= @C; ++n; }','n','Count how many subtractions are needed to reach zero or a negative value.')
 add('Strings','Find the number of characters before the terminator.','char s[] = "@X@Y";','strlen(s + @I)','The two words have ten total letters. Start counting at offset @I.')
 add('Conversions','Evaluate the explicit cast.','double z = @A.9;','(int)z * @B','Casting to int discards the fraction before multiplication.')
 add('Logical operators','Which integer does the condition produce?','int n = @A;','n % @C == 0 || n < @L','Logical OR returns 1 when at least one comparison succeeds and 0 otherwise.')
 add('For loops','What is the total of the even terms?','int sum = 0;\nfor(int i=0; i<@A; i+=2) sum += i;','sum','Add the even integers strictly below @A.')
 add('Pointers','What is the value after the indirect write?','int x = @A;\nint *p = &x;\n*p -= @B;','x','The pointer stores the address of x. Writing through it updates x.')
 add('Pointer arithmetic','Read through the offset pointer.','int a[] = {@B,@C,@V,@A,@L};\nint *p = a+2;','*(p + (@K - 2))','The offsets sum to @K, measured in elements.')
 add('Array size','How many elements were allocated?','double a[@L] = {0};','sizeof a / sizeof a[0]','Divide total array storage by the size of one element.')
 add('Initialization','Which array entries become zero?','int a[@L] = {@A, @B};','a[0]+a[@L-1]','Missing values in a partial initializer become zero.')
 add('Short circuit','Trace the conditional side effect.','int x = @A;\nif (x % 2 && ++x) x += @B;','x','Even values skip the increment. Odd values increment before the body adds @B.')
 add('Switch statements','Follow the selected cases.','int x = @A;\nswitch (x % 3) {\n case 0: x++;\n case 1: x *= @B; break;\n default: x -= @C;\n}','x','With remainder zero, execution falls through to case 1.')
 add('Structures','Does the original record change?','struct Point { int x, y; };\nstruct Point a = {@A,@B}, b = a;\nb.x += @C;','a.x + b.x','A structure assignment copies the integer members. Only b is modified.')
 add('Bit masks','Which low bits are kept?','unsigned a = @V;','a & (@P-1)','A power of two minus one is a mask of consecutive low one bits.')
 add('Unsigned arithmetic','What nonnegative remainder is obtained?','unsigned n = @A;','(n << 2) % @L','The left shift multiplies by four before the remainder is taken.')
 add('Strings','Where is the new end of the string?','char word[]="@X@Y";\nword[@N]=0;','strlen(word)','The inserted zero marks the new end of the string.')
 add('Do while','How many times is n incremented?','int x=@A, n=0;\ndo { n++; x /= 2; } while(x>@B);','n','A do-while loop always runs once before checking its condition.')
 add('Macros','How does this function-like macro expand?','#define TWICE(x) ((x)+(x))\nint n = @B;','TWICE(n + @C)','The parenthesized macro adds two copies of the sum.')
 add('Nested pointers','What does the double indirection update?','int x=@A, y=@B;\nint *p=&x, **q=&p;\n*q=&y; **q += @C;','x+y','Assigning through q redirects p to y. Only y is incremented.')
 add('Pointer increments','Which two values contribute?','int a[]={@A,@B,@C,@V};\nint *p=a;\nint x=*p++;\n++p;','x + *p','The postfix increment advances p after reading element 0. The next increment reaches element 2.')
 add('Pointer differences','Find the distance in elements.','long a[20];\nlong *p=&a[@A], *q=&a[@B];','p - q','Subtraction of pointers in the same array counts elements, not bytes.')
 add('Unevaluated operands','Does sizeof increment i?','int i=@A;\n(void)sizeof(i++);','i','The operand has non-variable integer type and is not evaluated.')
 add('Comma operator','Trace the ordered expressions.','int x=@B;','(x += @A, x *= @C, x - 1)','The comma operator sequences the updates and yields its last operand.')
 add('Memory movement','Which bytes remain after overlapping moves?','int a[]={@A,@B,@C,@L,@V};\nmemmove(a+1,a,3*sizeof *a);','a[1]+a[3]','memmove preserves the original source even when the ranges overlap. Slots 1 and 3 receive old slots 0 and 2.')
 add('Multidimensional arrays','Access a row through a pointer to an array.','int a[2][3]={{@A,@C,@V},{@B,@N,@L}};\nint (*p)[3]=a;','*(*(p+1)+2) + **p','Use row 1 column 2 and row 0 column 0.')
 add('Loop invariants','Trace the Euclidean loop.','int a=@V*2,b=@A*@C;\nwhile(b){ int r=a%b; a=b; b=r; }','a','Successive remainder steps preserve the greatest common divisor. The last nonzero divisor is the answer.')
 add('Designated initialization','What total is stored?','int a[8]={[1]=@A,[4]=@B,@C};','a[1]+a[2]+a[5]','The value after the designator for index 4 goes at index 5. Index 2 is zero.')
 add('Shift loop','How many one bits are present?','unsigned n=@V;\nint ones=0;\nwhile(n){ n &= n-1; ones++; }','ones','Each iteration clears the lowest set bit.')
 add('Scope','What value belongs to the outer name?','int x=@A;\n{ int x=@B; x+=@C; }\nx++;','x','The nested x shadows the outer variable. Only the final increment changes the outer value.')
 add('Negative division','Evaluate the signed remainder.','int n=-@A;','n % @C','C17 truncates division toward zero. The remainder is zero or has the sign of the dividend.')
def cpp():
 add('Expressions','Compute the combined quotient and remainder.','int x=@A, y=@B;','x / y + x % y','Use integer division and add the remainder.')
 add('Strings','Locate the substring.','string s="@X-@Y";','s.substr(@I,3)','The second parameter is a length. Start at index @I and take three characters.')
 add('Vectors','Inspect the last element.','vector<int> v={@A,@C};\nv.push_back(@B);','v.back()','push_back places the new element at the end.')
 add('References','Which value changes through the reference?','int x=@A;\nint& r=x; r+=@C;','x','A reference refers to the original object.')
 add('Pairs','Evaluate the two members.','pair<int,int> p={@B,@A};','p.second-p.first','second contains @A, first contains @B.')
 add('Range loops','What sum is accumulated?','int s=0;\nfor(int x: {@A,@B,@C}) s+=x;','s','Every value in the initializer list is added once.')
 add('Algorithms','Which endpoint wins the comparison?','','max(@A-@C,@B)','Evaluate the subtraction first, then select the larger argument.')
 add('Vectors','How many elements remain after resize?','vector<int> v(@V,1);\nv.resize(@L);','v.size()','resize sets the size directly. Capacity may remain larger.')
 add('Type conversion','What is printed after casting?','double x=@A.8;','static_cast<int>(x) - @B','Conversion to int discards the fraction.')
 add('Deque','Read the first element.','deque<int> d={@A,@B};\nd.push_front(@C);','d.front()','push_front prepends @C.')
 add('Strings','Count the letters and suffix.','string s="@X";\ns+=string(@N,\'z\');','s.size()','The word has five characters and the appended suffix has @N.')
 add('Stacks','Which value remains at the top?','stack<int> s;\ns.push(@A); s.push(@B); s.pop();','s.top()','The last pushed value leaves first.')
 add('Algorithms','Trace the sorted range.','vector<int> v={@V,@B,@C,@L,@A};\nsort(v.begin(),v.end());','v[@I]','Sort in ascending order before reading index @I.')
 add('Iterators','Which element follows the erase?','vector<int> v={@V,@A,@C,@B};\nauto it=v.erase(v.begin()+1);','*it','erase returns the iterator immediately after the removed element.')
 add('Maps','What sum belongs to the key?','map<string,int> m;\nm["@X"]+=@B; m["@X"]+=@A;','m["@X"]','A missing int value is initialized to zero, then both increments apply.')
 add('Sets','How many values are distinct?','set<int> s={@A,@C,@B,@N,@C};','s.size()','set keeps one copy of each value.')
 add('References','Which changes survive iteration by value?','vector<int> v={@A,@B};\nfor(auto x:v) x+=@L;','v[0]+v[1]','The loop modifies local copies, leaving the vector unchanged.')
 add('References','Which changes survive iteration by reference?','vector<int> v={@A,@B};\nfor(auto& x:v) x+=@L;','v[0]+v[1]','Both elements are incremented through references.')
 add('Queues','Which value moves to the front?','queue<int> q;\nfor(int x:{@A,@B,@C}) q.push(x);\nq.pop();','q.front()','The earliest inserted item is removed first.')
 add('Numeric algorithms','Determine the sum including its seed.','vector<int> v={@A,@C,@L};','accumulate(v.begin(),v.end(),@B)','accumulate begins with @B and adds the range.')
 add('Lambdas','Trace capture by value.','int n=@A;\nauto f=[n](int x){return n+x;};\nn+=@L;','f(@C)','The lambda keeps a copy of n at the time of construction.')
 add('Binary search','How many elements are below the key?','vector<int> v={1,3,4,6,9,11,13,15,18};','lower_bound(v.begin(),v.end(),@A) - v.begin()','lower_bound locates the first element not less than the key.')
 add('Priority queues','Which value is returned from the minimum heap?','priority_queue<int,vector<int>,greater<int>> p;\nfor(int x:{@A,@B,@C,@L}) p.push(x);\np.pop();','p.top()','greater makes the smallest value the head. Remove it, then read the next smallest.')
 add('String search','Where does the suffix begin?','string s=string(@N,\'_\')+"@X";','s.find("@X")','The word begins immediately after @N underscore characters.')
 add('Move semantics','Which object owns the integer?','auto p=make_unique<int>(@V);\nauto q=move(p);','p ? @B : *q','Moving a unique_ptr transfers ownership. The source is empty.')
 add('Overloading','Which callable is selected?','struct F {int operator()(int){return @A;}\n int operator()(double){return @B;} };','F{}(@C.0)','The decimal literal is a double and exactly matches the second overload.')
 add('Virtual dispatch','Which implementation is used?','struct A{virtual int n(){return @A;}};\nstruct B:A{int n() override{return @B;}};\nB b; A& a=b;','a.n()','The virtual call dispatches to the actual B object.')
 add('Object slicing','What happens when the derived object is copied by value?','struct A{virtual int n(){return @A;}};\nstruct B:A{int n() override{return @B;}};\nB b; A a=b;','a.n()','The standalone copy has type A. Its derived portion was sliced away.')
 add('Removal idiom','Find the size after erase-remove.','vector<int> v={@A,@B,@C,@B,@N};\nv.erase(remove(v.begin(),v.end(),@B),v.end());','v.size()','Remove every occurrence of @B, including any additional equal values.')
 add('Structured bindings','What does a reference binding change?','pair<int,int> p={@A,@B};\nauto& [x,y]=p;\nx+=y;','p.first','The binding x refers to the original first member.')
 add('Algorithms','What moves into the first slot?','vector<int> v={@A,@B,@C,@V,@L};\nrotate(v.begin(),v.begin()+@K,v.end());','v.front()','The middle iterator marks the new first element.')
 add('Lambda state','What does the second invocation return?','int x=@B;\nauto f=[x]() mutable {return x+=@C;};\nf();','f()','mutable permits the closure to keep changes to its captured copy.')
 add('RAII','What value survives destruction?','struct Guard{int& x; ~Guard(){x+=@C;}};\nint n=@A;\n{ Guard guard{n}; n*=2; }','n','The destructor runs on block exit after n has doubled.')
 add('Iterator ranges','Count matching values in a half-open range.','vector<int> v={@A,@B,@C,@L,@V};','count_if(v.begin()+1,v.end(),[](int x){return x % 2 == 0;})','Ignore the first value and count the even numbers among the rest.')
 add('Function objects','What product is accumulated?','vector<int> v={@B,@C,@N};','accumulate(v.begin(),v.end(),2,multiplies<int>())','The fold multiplies the starting value 2 by each element.')
 add('Integer promotion','Which value is calculated before assignment?','double q = @A / @B;','static_cast<int>(q * 10)','Both operands of division are integers. The truncated quotient is converted to double afterward.')
def dsa():
 add('Array traversal','Count elements larger than the threshold.','int count=0;\nfor(int x:new int[]{@A,@C,@L,@B,@V}) if(x>@B) count++;','count','Count each value strictly greater than @B.')
 add('Stack','Trace the LIFO operations.','Deque<Integer> s=new ArrayDeque<>();\ns.push(@A); s.push(@B); s.push(@C); s.pop();','s.peek()','Removing the last push exposes the second value.')
 add('Queue','Trace the FIFO operations.','Queue<Integer> q=new ArrayDeque<>();\nq.add(@B); q.add(@A); q.add(@L); q.remove();','q.peek()','The first value leaves, and the second becomes the head.')
 add('Linked list','Find the element after a head insertion.','var l=new LinkedList<>(List.of(@A,@B,@C));\nl.addFirst(@V);','l.get(2)','Inserting at the front shifts the old index 1 to index 2.')
 add('Hash set','How many unique keys remain?','Set<Integer> s=new HashSet<>();\nfor(int n:new int[]{@B,@A,@B,@C,@L}) s.add(n);','s.size()','Equal integer keys occupy one entry.')
 add('Linear search','Where is the first match?','int[] a={@C,@L,@A,@B,@L};\nint i=0; while(a[i]!=@B) i++;','i','Stop at the first value equal to @B, counting from zero.')
 add('Min heap','Find the smallest available value.','var q=new PriorityQueue<>(List.of(@A,@B,@N,@V));','q.peek()','A natural-order priority queue of integers exposes its minimum.')
 add('Maximum scan','What is the largest visited number?','int best=0;\nfor(int x:new int[]{@A,@B,@L,@C}) best=Math.max(x,best);','best','The running maximum never decreases.')
 add('Frequency table','How often does the target occur?','int count=0;\nfor(int n:new int[]{@C,@B,@L,@B,@C}) if(n==@C) count++;','count','Increment for every occurrence of @C including any ties.')
 add('Heap indexing','What is the parent index in a zero-based binary heap?','int child=@V;','(child-1)/2','Integer division of child minus one by two gives its parent.')
 add('Graph degree','Count incident edges in a star graph.','int edges=0;\nfor(int leaf=1;leaf<=@L;leaf++) edges++;','edges','Each leaf of a star has one edge to the center.')
 add('Big O tracing','Count the loop iterations.','int count=0;\nfor(int i=1;i<=@A;i*=2) count++;','count','Count powers of two starting at one and ending at or below @A.')
 add('Prefix sums','Find the sum of the inclusive range 1 through 3.','int[] a={@A,@B,@C,@L,@V};\nint[] p=new int[6];\nfor(int i=0;i<5;i++) p[i+1]=p[i]+a[i];','p[4]-p[1]','The difference cancels index 0 and includes indices 1, 2 and 3.')
 add('Two pointers','Find the pair sum nearest the outer ends after one step.','int[] a={1,3,5,7,9,11,13};\nint i=0,j=a.length-1;\nif(a[i]+a[j]<@V) i++; else j--;','a[i]+a[j]','Compare the initial sum 14 to @V. Move exactly one pointer inward.')
 add('Binary search','How many probes are needed?','int lo=0,hi=20,k=0;\nwhile(lo<=hi){ int mid=(lo+hi)/2; k++;\n if(mid==@A) break;\n if(mid<@A) lo=mid+1; else hi=mid-1;\n}','k','Each midpoint is one probe. Exclude it after a failed comparison.')
 add('Sliding windows','Find the largest sum of two adjacent elements.','int[] a={@B,@V,@C,@A,@L}; int best=0;\nfor(int i=1;i<a.length;i++)\n best=Math.max(best,a[i-1]+a[i]);','best','Compare the four adjacent pair sums. Do not combine nonadjacent values.')
 add('Bubble sort','What ends up at the far right after one pass?','int[] a={@V,@B,@A,@C,@L};\nfor(int i=0;i<4;i++) if(a[i]>a[i+1]){\n int x=a[i];a[i]=a[i+1];a[i+1]=x;\n}','a[4]','In one left-to-right pass the maximum moves to the last slot.')
 add('Recursion','Find the recursive digit sum.','class F{int sum(int x){\n return x==0 ? 0 : x%10+sum(x/10);\n}}','new F().sum(@V*@A)','Multiply first, then remove and add decimal digits from right to left.')
 add('Hashing','How many hash buckets are occupied?','var used=new HashSet<Integer>();\nfor(int x:new int[]{@A,@B,@C,@L,@V}) used.add(x%@N);','used.size()','Different keys with equal remainders occupy one bucket.')
 add('Deque','Trace both ends of the deque.','Deque<Integer> q=new ArrayDeque<>();\nq.addLast(@B);q.addFirst(@A);\nq.addLast(@V);q.removeFirst();','q.peekLast()-q.peekFirst()','The last and first remaining values are @V and @B.')
 add('Ordered sets','Find the strict successor.','var s=new TreeSet<>(List.of(1,4,8,11,14,18,24));','s.higher(@A)','higher selects the smallest stored element strictly above @A.')
 add('BST search','How many comparisons find the target in this balanced tree?','int[] tree={8,4,12,2,6,10,14};\nint target=tree[@K], i=0, count=1;\nwhile(tree[i]!=target){\n i=2*i+(target<tree[i]?1:2); count++;\n}','count','Compare at the root and follow the indicated child until the target is found.')
 add('Circular queue','Determine the wrapped rear index.','int rear=@B;\nfor(int i=0;i<@A;i++) rear=(rear+1)%@L;','rear','Add the number of steps to the original rear and take the remainder modulo @L.')
 add('Recurrence','Compute the number of ways to climb the stairs.','int a=1,b=1;\nfor(int n=2;n<=@L;n++){\n int c=a+b; a=b; b=c;\n}','b','Each step can be reached from the two preceding steps.')
 add('Graph traversal','Find the shortest hop count in an undirected path.','int[] dist=new int[@V+1];\nArrays.fill(dist,-1); dist[@B]=0;\nQueue<Integer> q=new ArrayDeque<>(); q.add(@B);\nwhile(!q.isEmpty()){ int x=q.remove();\n for(int y:new int[]{x-1,x+1})\n  if(y>=0&&y<dist.length&&dist[y]<0){\n   dist[y]=dist[x]+1; q.add(y); }\n}','dist[@A]','Breadth-first search explores adjacent integers one layer at a time. The distance is the absolute difference.')
 add('Monotonic stack','Find the first greater element to the right of the first item.','int[] a={@L,@C,@B,@A,@V};\nDeque<Integer> s=new ArrayDeque<>();\nfor(int i=4;i>0;i--){\n while(!s.isEmpty()&&s.peek()<=a[i]) s.pop();\n s.push(a[i]);\n}\nwhile(!s.isEmpty()&&s.peek()<=a[0]) s.pop();','s.peek()','Scanning from the right removes candidates dominated by a closer equal or larger element.')
 add('Dynamic programming','Compute the length of the longest strictly increasing subsequence.','int[] a={@B,@C,@N,@A,@L,@V};\nint[] dp={1,1,1,1,1,1};\nfor(int i=1;i<6;i++) for(int j=0;j<i;j++)\n if(a[j]<a[i]) dp[i]=Math.max(dp[i],dp[j]+1);','Arrays.stream(dp).max().getAsInt()','Each entry stores the longest increasing subsequence ending there. Equal numbers do not extend a subsequence.')
 add('Dynamic programming','Solve a zero-one knapsack with capacity five.','int[] w={2,3,5},v={@B,@C,@A},dp=new int[6];\nfor(int i=0;i<3;i++) for(int j=5;j>=w[i];j--)\n dp[j]=Math.max(dp[j],dp[j-w[i]]+v[i]);','dp[5]','Descending capacities prevent item reuse. Compare the combined value of weights 2 and 3 with weight 5.')
 add('Shortest paths','Find the cheaper route from node 0 to node 2.','int[][] d={{0,@B,@A},{99,0,@C},{99,99,0}};\nfor(int k=0;k<3;k++)for(int i=0;i<3;i++)\n for(int j=0;j<3;j++) d[i][j]=Math.min(d[i][j],d[i][k]+d[k][j]);','d[0][2]','The direct cost is @A. The path through vertex 1 costs @B plus @C.')
 add('Interval DP','What maximum nonadjacent sum can be selected?','int prev=0,best=0;\nfor(int v:new int[]{@A,@V,@C,@B,@L}){\n int next=Math.max(best,prev+v);\n prev=best;best=next;\n}','best','At each step skip the item or take it with the best total from two positions back.')
 add('Disjoint sets','Find the representative after following parent links.','int[] p={1,2,2,4,5,5};\nint x=@K;\nwhile(p[x]!=x) x=p[x];','x','A representative points to itself. Follow parent pointers until the index stops changing.')
 add('Binary indexed tree','How many Fenwick tree entries does a prefix query read?','int i=@V,count=0;\nwhile(i>0){count++; i-=i&-i;}','count','Subtracting the lowest set bit visits exactly one entry per one bit.')
 add('Divide and conquer','Count strictly inverted index pairs.','int[] a={@V,@L,@C,@B,@A}; int count=0;\nfor(int i=0;i<5;i++)for(int j=i+1;j<5;j++)\n if(a[i]>a[j]) count++;','count','Count the smaller values to the right of each index and add the counts. Ties are excluded.')
 add('Kadane algorithm','Find the maximum contiguous subarray sum.','int best=0,end=0;\nfor(int v:new int[]{@A,-@B,@C,-@V,@L}){\n end=Math.max(v,end+v); best=Math.max(best,end);\n}','best','At each index either begin a new segment or extend the old segment. Keep the largest sum encountered.')
 add('Range queries','Find the total after inclusive range increments.','int[] diff=new int[10];\ndiff[1]+=@A; diff[4]-=@A;\ndiff[3]+=@C; diff[6]-=@C;\nint v=0,s=0;\nfor(int i=0;i<9;i++){v+=diff[i]; s+=v;}','s','Both updates cover three positions. Their effects add at the overlap.')
 add('Fast exponentiation','Compute a modular power.','int b=@B,e=@L,r=1;\nwhile(e>0){if((e&1)==1) r=r*b%17;\n b=b*b%17; e>>=1;\n}','r','Process exponent bits from least significant to most significant. Square the base modulo 17 each time.')
def emit(course,pre,expr):
 if course=='python':return pre+'\nprint('+expr+')'
 if course in ('java','dsa'):return pre+'\nSystem.out.println('+expr+');'
 if course=='cpp':return pre+'\ncout << ('+expr+') << "\\n";'
 return pre+'\nprintf("%d\\n", (int)('+expr+'));'
def run(course,blocks,tmp):
 tmp=Path(tmp)
 if course=='python':
  src='\n'.join('def q'+str(i)+'():\n'+'\n'.join('    '+x for x in b.splitlines())+'\nq'+str(i)+'()' for i,b in enumerate(blocks))
  cmd=[sys.executable,'test.py'];name='test.py'
 else:
  body='\n'.join('{\n'+b+'\n}' for b in blocks)
  if course in ('java','dsa'):
   src='import java.util.*; public class Test{public static void main(String[] args){\n'+body+'\n}}'
   name='Test.java';ecj=os.getenv('ECJ')
   build=(['java','-jar',ecj,'-17','-nowarn'] if ecj else ['javac','--release','17'])+[name];cmd=['java','Test']
  else:
   cppmode=course=='cpp'
   std=['g++','-std=c++17'] if cppmode else ['gcc','-std=c17']
   src=('#include <iostream>\n#include <algorithm>\n#include <memory>\n#include <stack>\n#include <string>\n#include <vector>\n#include <map>\n#include <set>\n#include <deque>\n#include <numeric>\n#include <queue>\nusing namespace std;\n' if cppmode else '#include <stdio.h>\n#include <string.h>\n')+'int main(){\n'+body+'\n}'
   name='test.cpp' if cppmode else 'test.c'
   build=std+['-O1','-fsanitize=undefined','-fno-sanitize-recover=all',name,'-o','prog'];cmd=[str(tmp/'prog')]
 (tmp/name).write_text(src)
 if course!='python':subprocess.run(build,cwd=tmp,check=True)
 return subprocess.check_output(cmd,cwd=tmp,text=True).splitlines()
def bank(course):
 blocks=[emit(course,p,e).strip() for _,_,p,e,_ in parts]
 assert len(blocks)==len(set(blocks))==180,(course,len(blocks),len(set(blocks)))
 with tempfile.TemporaryDirectory() as td:answers=run(course,blocks,td)
 assert len(answers)==180,(course,len(answers))
 records=[]
 def mc(level,topic,prompt,code,solution,others,hint):
  opts=[solution]+others[:3];rng.shuffle(opts)
  assert len(opts)==4 and len(set(opts))==4
  records.append(dict(level=level,topic=topic,prompt=prompt,code=code,choices=opts,correct=opts.index(solution),explanation=hint))
 for idx,((topic,prompt,_,_,hint),code,solution) in enumerate(zip(parts,blocks,answers)):
  pool=[]
  try:
   a=int(solution);pool=[str(a+k) for k in [-1,1,2,-2,3] if a+k>=0 or a<0];pool.extend([str(2*a),str(a+5)])
  except ValueError:pool=[]
  window=idx//5*5
  pool.extend(answers[window:window+5]);pool.extend([solution[::-1],solution.upper(),solution.lower(),solution+'0','None'])
  pool=list(dict.fromkeys(p for p in pool if p!=solution))
  main=pool[:5];rng.shuffle(main)
  choices=main+pool[5:]
  if solution.lstrip('-').isdigit():
   seen={int(solution)}
   for j,item in enumerate(choices):
    if not item.lstrip('-').isdigit() or int(item) in seen:
     n=int(solution)+1
     while n in seen:n+=1
     choices[j]=str(n)
    seen.add(int(choices[j]))
  mc(levels[idx//60],topic,prompt,code,solution,choices,hint)
 concepts=Path(__file__).with_name('concepts.txt')
 if concepts.exists():
  lines=concepts.read_text().split('['+course+']')[1].split('[')[0].strip().splitlines()
  assert len(lines)==20
  for i,line in enumerate(lines):
   prompt,sol,a,b,c,hint=line.split('|')
   mc(levels[0 if i<10 else 1 if i<15 else 2],'Concepts',prompt,'',sol,[a,b,c],hint)
  assert len(records)==200
 # Rotate exercise families across five learning sets, then distribute concepts.
 merged=[]
 for j,lvl in enumerate(levels):
  group=[r for r in records if r['level']==lvl]
  ex=[r for r in group if r['code']]; theory=[r for r in group if not r['code']]
  for i in range(5):
   merged.extend(ex[i::5]);merged.extend(theory[i::5])
 for i,r in enumerate(merged):r['id']=course+'-'+str(i+1).zfill(3)
 (out/(course+'.json')).write_text(json.dumps(merged,ensure_ascii=False,indent=1))
 print(course,len(merged),len(blocks),'compiled or executed',flush=True)
for course,maker in zip(courses,[java,python,c,cpp,dsa]):
 parts=[];maker();bank(course)

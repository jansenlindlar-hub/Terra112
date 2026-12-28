// Welche Fragen stellt eine Welt an ihre Bewohnerin? Öffentlich bekannt und in jeder Tiefe dieselbe Art, nur so kann eine Welt an sich selbst proben, was sie noch nicht beantworten kann.
//   folge   Fang frisch an, tu das alles nacheinander: Was zeigt sich am Ende?
const LAUF = [1, 1, 1, 2, 2, 3, 4];
export const FRAGEN = {
  folge(k, w) { const n = 2 + Math.floor(w() * 9), L = []; while (L.length < n) { const a = Math.floor(w() * k); for (let i = LAUF[Math.floor(w() * 7)]; i > 0 && L.length < n; i--) L.push(a); } L.push(Math.floor(w() * k)); return L; },
};

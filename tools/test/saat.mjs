// Fester Zufall für Tests. Als Erstes einbinden: Module, die sich Math.random beim Laden merken, bekommen dann schon diesen.
let s = 20261226; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
/** Von hier an dieselbe Folge wie bei jedem anderen Lauf mit dieser Zahl */
export const saat = (n) => { s = (n >>> 0) % 2147483646 + 1; };

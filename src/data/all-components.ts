// All gallery components: the original library plus the 480 migrated Lucian designs,
// split into chunks so no single data file is huge.
import components from './components.json' with { type: 'json' }
import lucian1 from './lucian-1.json' with { type: 'json' }
import lucian2 from './lucian-2.json' with { type: 'json' }
import lucian3 from './lucian-3.json' with { type: 'json' }
import lucian4 from './lucian-4.json' with { type: 'json' }
import lucian5 from './lucian-5.json' with { type: 'json' }
import lucian6 from './lucian-6.json' with { type: 'json' }
export const ALL_COMPONENTS = [...lucian1, ...lucian2, ...lucian3, ...lucian4, ...lucian5, ...lucian6, ...components]

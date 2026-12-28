import type { BloqueId, BuildingType, CivId, Cost, MapKind, MetaId, Res, UnitType, Upgrade } from './data';

export interface Rect { x0: number; y0: number; x1: number; y1: number }

/** Orden vigente de una unidad. */
export type Order =
  | { t: 'idle' }
  | { t: 'move' | 'amove'; x: number; y: number; /** paso del grupo */ v?: number }
  | { t: 'patrol'; ax: number; ay: number; bx: number; by: number; leg: 0 | 1 }
  /** `auto`: lo eligió la unidad sola. `then`: qué sigue haciendo después. */
  | { t: 'attack'; target: number; then?: Order; auto?: { x: number; y: number } }
  | { t: 'heal'; target: number; then?: Order }
  /** Un Maestro hablándole a una unidad rival. */
  | { t: 'convence'; target: number; then?: Order; auto?: { x: number; y: number } }
  | { t: 'garrison'; target: number }
  /** Acompañar a una unidad propia; las tropas la defienden y vuelven a su lado. */
  | { t: 'escolta'; target: number }
  /** El Explorador recorre solo lo que falta ver. `no`: zonas a las que no pudo llegar. */
  | { t: 'explora'; x: number; y: number; no: number[] }
  | { t: 'gather'; tile: number; res: Res }
  | { t: 'farm'; target: number }
  | { t: 'build'; target: number }
  | { t: 'trade'; lonja: number; feria: number; leg: 0 | 1 };

/** Lo que hace una facción y el otro tiene que enterarse. */
export type Suceso = 'huelga' | 'credito' | 'saldado';
/** `quieta`: mantiene su posición. `paz`: no ataca por su cuenta. */
export type Stance = 'agresiva' | 'defensiva' | 'quieta' | 'paz';

export interface Unit {
  id: number; kind: 'unit'; type: UnitType; owner: number; x: number; y: number; hp: number;
  order: Order;
  path: number[]; // casillas pendientes
  needPath: boolean; stuck: number; retries: number;
  cd: number;
  carry: number; carryRes: Res | null; returning: boolean;
  taskRes: Res | null; taskTime: number; pause: number;
  stance: Stance;
  /** Tarea a retomar al salir de un refugio. */
  resume: Order | null;
  /** Órdenes en cadena: lo que hace al terminar lo de ahora. */
  cola?: Order[];
  /** La despidió su dueño: no cuenta como caída. */
  despedida?: boolean;
  /** Cuánto le falta para cambiar de bando (0 a 1) y en qué paso le hablaron por última vez. */
  duda?: number; dudaEn?: number;
  /** La Destrucción Creativa: es de una era anterior y aguanta menos. */
  vieja?: boolean;
  /** Casillas que viene corriendo sin frenar: el Jinete carga. */
  corre?: number;
  /** Llegó con una palabra mágica: es el colectivo. */
  bondi?: boolean;
}

/** Un tiro en el aire: pega donde apuntó, así que se puede esquivar. */
export interface Proyectil { x0: number; y0: number; x: number; y: number; /** pasos que faltan */ falta: number; blanco: number; poder: number; de: { id: number; kind: 'unit' | 'building'; type: UnitType | BuildingType; owner: number } }

/** `pago`: lo que costó al encargarlo; es lo que se devuelve. */
export interface Job { t: 'unit' | 'age' | 'upgrade'; id: string; left: number; total: number; pago?: Cost }

export interface Building {
  id: number; kind: 'building'; type: BuildingType; owner: number; x: number; y: number; hp: number;
  done: boolean; progress: number; queue: Job[];
  rally: { x: number; y: number } | null;
  cd: number; farmer: number;
  inside: Unit[];
  leaving?: boolean;
  /** Cuántos salen aunque el resto se quede. */
  sale?: number;
}

export type Entity = Unit | Building;

export interface Player {
  civ: CivId;
  /** Con qué actitud nacen sus unidades; sin esto, agresiva. */
  actitud?: Stance;
  bot: 'facil' | 'normal' | 'dificil' | null;
  res: Record<Res, number>;
  era: number;
  upgrades: Upgrade[];
  favorite: Res;                         // La Ventaja Comparativa
  priorities: Record<Res, number> | null; // La Conciencia de Clase
  /** La Planificación: meta en curso. `desde` es la cuenta al elegirla y `hasta`, el paso en que vence. */
  plan: { meta: MetaId; desde: number; objetivo: number; premio: number; hasta: number; cumplida: boolean } | null;
  /** Paso hasta el que rinde menos por no haber cumplido. */
  castigo: number;
  /** Campaña: ánimo de la gente después de un dilema (0,08 = juntan 8% más). */
  animo?: { k: number; hasta: number };
  /** La Destrucción Creativa: paso hasta el que entrena más rápido por una mejora. */
  impulso: number;
  /** La Demanda Efectiva: lo gastado en el último minuto (se va apagando), lo que debe y desde cuándo puede volver a pedir. */
  gasto?: number; deuda?: number; credito?: number;
  /** La Huelga General: hasta cuándo dura la de ahora, desde cuándo puede llamar a otra y cuántas lleva. */
  huelga?: { hasta: number; lista: number; n: number };
  /** Sucesos propios que todavía no se avisaron. */
  sucesos?: Suceso[];
  /** Pensadores elegidos y si ya se usó su golpe. Sin esto, la partida no los tiene. */
  golpes?: { id: GolpeId; usado?: number }[];
  /** Paso hasta el que rinde de más por un golpe. */
  faena?: number;
  /** Palabras mágicas: ve todo, y todo le sale volando. */
  todo?: boolean; alambre?: boolean;
  /** La Planificación: paso hasta el que la Brigada sale más barata. */
  brigada?: number;
  explored: number[];
  visible: number[];
  seen: Record<string, { type: BuildingType; x: number; y: number; owner: number }>;
  alert: { x: number; y: number; tick: number } | null;
  stats: { gathered: number; trained: number; lost: number; killed: number; built: number; razed: number; /** sin murallas ni puertas */ obras: number;
    /** Para las victorias por la idea: viajes de caravana, metas cumplidas, unidades sumadas y pasos con un puesto junto al rival. */
    viajes?: number; metas?: number; sumadas?: number; frente?: number;
    /** Pasos con pleno empleo, créditos pedidos y trabajadores que pararon. */
    pleno?: number; creditos?: number; huelguistas?: number; /** Ovejas que llegaron a la Sede. */ ovejas?: number; /** Metal que dieron los sellos. */ sellos?: number };
  /** Camino a la victoria de su facción. `falta`: pasos de cuenta final que quedan, o null si no arrancó. */
  idea?: { falta: number | null; espera: number; terreno: number; cerca: boolean };
}

export type GolpeId = 'vista' | 'faena' | 'obra' | 'corte' | 'refuerzo' | 'animo';
export type SucesoId = 'feria' | 'cosecha' | 'incendio' | 'crecida' | 'niebla' | 'hallazgo';

export interface State {
  version: 2;
  /** Cuántas eras hay. Las partidas de antes tenían tres. */
  eras?: number;
  size: number;
  kind: MapKind;
  popMax: number;
  /** Precio de cada recurso en el mercado (1 = normal). */
  market: Record<Res, number>;
  /** 'conquista': solo se gana por la Sede (también las partidas guardadas viejas). */
  reglas?: 'ideas' | 'conquista';
  /** Cada 10 s: población, ejército, recolectado y, con ideas, puntaje de cada bando. */
  puntaje?: number[][];
  history: number[][];
  /** Momentos para el gráfico final: quién pasó de era, el primer ataque y las obras finales. */
  hitos?: { t: number; p: number; q: 'era' | 'ataque' | 'obra'; n?: number }[];
  seed: number;
  rng: number;
  tick: number;
  nextId: number;
  /** 0 libre, 1 agua, 2 roca, 3 comida, 4 materiales, 5 metal, 6 piedra */
  tiles: number[];
  amounts: number[];
  ferias: { x: number; y: number }[];
  starts: { x: number; y: number }[];
  players: Player[];
  ents: Entity[];
  tiros?: Proyectil[];
  /** Capítulo en curso: por qué objetivo va y qué eligió en cada dilema. */
  /** Revancha de un capítulo: qué facción jugaba de local. */
  revancha?: CivId;
  /** `ritmo`: cuándo ataca el rival por primera vez (minutos), cada cuánto y con cuántos como mucho. Sin esto (partidas viejas) ataca como en una partida libre. */
  campana?: { ritmo?: { primera: number; cada: number; tope: number }; cap: CivId; paso: number; eligio: number[]; cansados: boolean; prioridades: string; /** La batalla que cierra la campaña de ese bando. */ final?: BloqueId; /** Pueblos que todavía están en camino. */ aliados?: CivId[]; llegaron?: number };
  /** Sucesos del Valle. Sin esto (partidas viejas, tutorial o apagados) no pasa ninguno. */
  valle?: { n: number; prox: number; ahora?: { que: SucesoId; desde: number; hasta: number; tiles: number[]; empezo: boolean; /** casillas ya quemadas */ van: number } };
  /** Zonas del mapa bajo un golpe, y golpes que todavía no se mostraron. */
  zonas?: { que: GolpeId; p: number; x: number; y: number; r: number; hasta: number }[];
  golpeados?: { p: number; id: GolpeId; x: number; y: number }[];
  /** Ovejas sueltas: `de` es su dueño (-1, nadie todavía). */
  /** Sellos del rey: de quién es cada uno, quién lo está tomando y cuánto le falta (0 a 1). */
  sellos?: { x: number; y: number; de: number; quien: number; va: number }[];
  ovejas?: { x: number; y: number; de: number; camino: number[]; espera?: number }[];
  /** Se usó alguna palabra mágica: no cuenta para los logros. */
  trampa?: boolean;
  winner: number | null;
  endReason: 'sede' | 'rendicion' | 'tiempo' | 'idea' | null;
  bots: unknown[];
}

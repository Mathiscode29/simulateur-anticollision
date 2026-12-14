/**
 * Modèle de manœuvrabilité de Nomoto (1er ordre, terme non linéaire de Norrbin), complété d'équations d'avance et
 * d'embardée simplifiées. Sert aux navires porteurs pour lesquels aucun jeu complet de coefficients MMG n'est publié.
 *
 * Référence : K. Nomoto, T. Taguchi, K. Honda, S. Hirano, « On the steering qualities of ships »,
 * International Shipbuilding Progress 4(35), 1957 ; N. H. Norrbin, « On the design and analysis of the zig-zag test
 * on base of quasi-linear frequency response », SSPA, 1963 ; T. I. Fossen, « Handbook of Marine Craft Hydrodynamics
 * and Motion Control », Wiley, 2011, § 7.2.
 *
 * Lacet (K', T' adimensionnels, r' = r·L/U) :
 *   T ṙ + r + α'·r'²·r = K δ, avec T = T'·L/U et K = K'·U/L.
 * La barre agit avec la vitesse de l'eau sur le safran Ur (souffle de l'hélice compris), la carène avec la vitesse du navire :
 *   ṙ = [K'·Ur²·δ / L² − (Uh/L)·r·(1 + α'·r'²)] / T'  (Uh = max(U, 0,3 m/s)).
 * À vitesse établie (Ur = Uh = U) on retrouve l'équation de Nomoto. Ur = max(u, wash·Us·e) : en lançant la machine
 * en avant navire stoppé, le souffle sur le safran donne de l'effet de barre (« coup de fouet »).
 *
 * Avance : m(1+mx)·u̇ = Rs·e|e|·(1 + 0,6·(1 − u/(e·Us))) (en avant ; en arrière ×astern) − Rs·(u/Us)|u/Us|·(1 + cT·r'²) + vent.
 * e est le régime machine (fraction de l'allure mer) : à e constant, la vitesse établie en ligne droite vaut e·Us,
 * comme les crans du transmetteur. Le terme cT·r'² reproduit la perte de vitesse en giration.
 *
 * Embardée : la vitesse transversale tend vers la dérive cinématique v = −xpp·L·r (point pivot à xpp·L sur l'avant
 * du milieu), freinée par une traînée transversale linéaire et quadratique ; le vent et le propulseur d'étrave s'y ajoutent.
 *
 * Tous les paramètres des navires Nomoto sont des VALEURS D'ENTRAÎNEMENT ESTIMÉES, calées sur des ordres de grandeur
 * de fiches pilotes de navires comparables (giration, arrêt) et vérifiées aux critères OMI MSC.137(76) ; elles ne
 * proviennent pas d'essais du navire réel. Unités SI dans ce module.
 */

export interface NomotoParams {
  /** Longueur entre perpendiculaires (m), largeur (m), tirant d'eau en charge (m), déplacement (m³). */
  L: number; B: number; d: number; displ: number;
  /** Vitesse de service (m/s), correspondant au régime e = 1 (allure mer). */
  Us: number;
  /** Gain et constante de temps adimensionnels, terme non linéaire de Norrbin. */
  K: number; T: number; alpha: number;
  /** Souffle de l'hélice sur le safran : Ur ≥ wash·Us·e en marche avant. */
  wash: number;
  /** Point pivot (fraction de L sur l'avant du milieu). */
  xpp: number;
  /** Masse ajoutée en avance et en embardée, inertie ajoutée en lacet (fractions de la masse ou de l'inertie). */
  mx: number; my: number; jz: number;
  /** Résistance à la vitesse de service (N) = poussée en allure mer. */
  Rs: number;
  /** Poussée en arrière rapportée à la poussée en avant au même régime. */
  astern: number;
  /** Perte de vitesse en giration : traînée ajoutée Rs·(u/Us)²·cT·r'². */
  cT: number;
  /** Traînée transversale : coefficients linéaire et quadratique (rapportés à ½ρLd). */
  CyL: number; CyQ: number;
  /** Fardage frontal et latéral (m²). */
  AF: number; AL: number;
  rho: number;
}

export interface NomotoState { u: number; v: number; r: number }

export interface NomotoInput {
  /** angle de barre (rad), > 0 tribord */
  delta: number;
  /** régime machine (fraction de l'allure mer, < 0 en arrière) */
  e: number;
  /** vent apparent dans le repère navire : vitesse (m/s), angle d'où il vient (rad, 0 = de l'avant, > 0 = de tribord) */
  windSpeed: number; windAngle: number;
  /** propulseur d'étrave : poussée transversale (N, > 0 = étrave poussée sur tribord) et position (m sur l'avant du milieu) */
  thrust?: number; xT?: number;
}

const RHO_AIR = 1.225;
/** Surcroît de poussée au point fixe (hélice qui tourne navire stoppé) par rapport à la poussée à vitesse établie. */
const KB = 0.6;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Dérivées (u̇, v̇, ṙ). */
export function nomotoDeriv(p: NomotoParams, s: NomotoState, inp: NomotoInput): NomotoState {
  const { L, d, rho, Us } = p;
  const m = rho * p.displ, U = Math.hypot(s.u, s.v), Uh = Math.max(U, 0.3);
  const rp = (s.r * L) / Uh;
  // vitesse de l'eau sur le safran : souffle de l'hélice en marche avant, effet réduit en marche arrière
  const e = inp.e, ue = Math.max(s.u, 0);
  const Ur = e > 0 ? Math.max(ue, p.wash * Us * e) : s.u >= 0 ? ue : 0.3 * Math.abs(s.u);
  // vent (mêmes coefficients simplifiés que le modèle MMG)
  const qa = 0.5 * RHO_AIR * inp.windSpeed * inp.windSpeed;
  const XW = qa * p.AF * -0.7 * Math.cos(inp.windAngle);
  const YW = qa * p.AL * -0.85 * Math.sin(inp.windAngle);
  // propulseur d'étrave : efficacité réduite avec la vitesse, comme pour le modèle MMG
  const YT = inp.thrust ? inp.thrust / (1 + U * U) : 0, NT = YT * (inp.xT ?? 0);
  // avance
  // poussée : plus forte que la résistance quand le navire est plus lent que la vitesse établie du régime (point fixe ≈ 1,6 Rs·e²)
  const XP = e >= 0 ? p.Rs * e * e * (1 + KB * clamp01(1 - s.u / (e * Us + 1e-6))) : -p.astern * p.Rs * e * e * (1 + KB);
  const ur = s.u / Us, XR = -p.Rs * ur * Math.abs(ur) * (1 + p.cT * Math.min(rp * rp, 1));
  const du = (XP + XR + XW) / (m * (1 + p.mx));
  // lacet
  const Iz = m * (0.25 * L) ** 2 * (1 + p.jz);
  const dr = ((p.K * Ur * Ur * inp.delta) / (L * L) - (Uh / L) * s.r * (1 + p.alpha * rp * rp)) / p.T + NT / Iz;
  // embardée : écart à la dérive cinématique, freiné par la traînée transversale
  const q = 0.5 * rho * L * d, dv = s.v + p.xpp * L * s.r;
  const Yd = -q * (p.CyL * Uh * dv + p.CyQ * dv * Math.abs(dv));
  const dvdt = (Yd + YW + YT) / (m * (1 + p.my));
  return { u: du, v: dvdt, r: dr };
}

/** Pas d'intégration RK4. */
export function nomotoStep(p: NomotoParams, s: NomotoState, inp: NomotoInput, dt: number): NomotoState {
  const add = (a: NomotoState, b: NomotoState, h: number): NomotoState => ({ u: a.u + b.u * h, v: a.v + b.v * h, r: a.r + b.r * h });
  const k1 = nomotoDeriv(p, s, inp);
  const k2 = nomotoDeriv(p, add(s, k1, dt / 2), inp);
  const k3 = nomotoDeriv(p, add(s, k2, dt / 2), inp);
  const k4 = nomotoDeriv(p, add(s, k3, dt), inp);
  return {
    u: s.u + (dt / 6) * (k1.u + 2 * k2.u + 2 * k3.u + k4.u),
    v: s.v + (dt / 6) * (k1.v + 2 * k2.v + 2 * k3.v + k4.v),
    r: s.r + (dt / 6) * (k1.r + 2 * k2.r + 2 * k3.r + k4.r),
  };
}

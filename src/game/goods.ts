/** Lo que venden el ultramarinos y el bar: se toma allí mismo y devuelve vida. */
export interface Good {
  id: string;
  name: string;
  price: number;
  heal: number;
  text: string;
  /** Una ronda para los de alrededor: caes mejor. */
  treat?: boolean;
}

export const GOODS_ON_SALE: Record<'store' | 'bar', readonly Good[]> = {
  store: [
    { id: 'water', name: 'Agua fresca', price: 1, heal: 8, text: 'Una botella de la nevera del fondo.' },
    { id: 'orange', name: 'Naranjas', price: 2, heal: 14, text: 'De temporada y con su hoja.' },
    { id: 'sandwich', name: 'Bocadillo de lomo', price: 5, heal: 32, text: 'Pan del día y lomo con queso de la tierra.' },
    { id: 'medkit', name: 'Botiquín', price: 28, heal: 100, text: 'Vendas, alcohol y tiritas. Como nuevo.' },
  ],
  bar: [
    { id: 'coffee', name: 'Café solo', price: 2, heal: 10, text: 'Corto, cargado y sin prisas.' },
    { id: 'tortilla', name: 'Pincho de tortilla', price: 4, heal: 26, text: 'Con cebolla. Aquí no hay discusión.' },
    { id: 'migas', name: 'Migas extremeñas', price: 9, heal: 60, text: 'Con torreznos y pimiento. Plato de cuchara y siesta.' },
    { id: 'round', name: 'Invitar a una ronda', price: 18, heal: 5, treat: true, text: 'Para todos los que estén cerca. Se olvidan muchos rencores.' },
  ],
};

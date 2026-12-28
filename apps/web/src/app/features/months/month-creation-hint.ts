import { type MonthRef } from "../../core/models";
import {
	closestMonth,
	compareMonths,
	monthLabel
} from "../../shared/utils/month-calendar";

const UNKNOWN_MONTHS_HINT =
	"Al crearlo se copian las secciones del mes más cercano, si tienes otro. Los asientos que se repiten solo llegan desde meses anteriores.";
const FIRST_MONTH_HINT =
	"Será el único mes de tu libro, así que parte vacío: tú creas sus secciones.";

export function monthCreationHint(
	month: MonthRef,
	existing: readonly MonthRef[] | null
): string {
	if (!existing) {
		return UNKNOWN_MONTHS_HINT;
	}
	const source = closestMonth(existing, month);
	if (!source) {
		return FIRST_MONTH_HINT;
	}
	const sourceName = monthLabel(source).toLowerCase();
	return compareMonths(source, month) < 0
		? `Al crearlo se copian las secciones de ${sourceName} y los asientos que se repiten cada mes o van en cuotas, sin pagar y sin ítems.`
		: `Es anterior a todos tus meses: al crearlo se copian las secciones de ${sourceName}, el más cercano, pero nace sin asientos.`;
}

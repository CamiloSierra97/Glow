export function toFiniteNumber(value, fallback = 0, { min, field = "El valor" } = {}) {
    const isMissing =
        value === null ||
        value === undefined ||
        (typeof value === "string" && value.trim() === "");
    const candidate = isMissing ? fallback : value;

    if (typeof candidate !== "number" && typeof candidate !== "string") {
        throw new TypeError(`${field} debe ser un número válido.`);
    }

    const number =
        typeof candidate === "string" ? Number(candidate.trim()) : candidate;
    if (!Number.isFinite(number)) {
        throw new TypeError(`${field} debe ser un número finito.`);
    }
    if (min !== undefined && number < min) {
        throw new RangeError(`${field} debe ser mayor o igual a ${min}.`);
    }

    return number;
}

export function toPositiveNumber(value, { field = "El monto" } = {}) {
    const number = toFiniteNumber(value, 0, { min: 0, field });
    if (number <= 0) {
        throw new RangeError(`${field} debe ser mayor que 0.`);
    }
    return number;
}

export function toIsoDateOrNull(value) {
    if (
        value === null ||
        value === undefined ||
        (typeof value === "string" && value.trim() === "")
    ) {
        return null;
    }

    let rawDate;
    if (value instanceof Date) {
        if (!Number.isFinite(value.getTime())) {
            throw new TypeError("La fecha debe tener formato YYYY-MM-DD.");
        }
        rawDate = value.toISOString();
    } else if (typeof value === "string") {
        rawDate = value.trim();
    } else {
        throw new TypeError("La fecha debe tener formato YYYY-MM-DD.");
    }

    const match = rawDate.match(/^(\d{4}-\d{2}-\d{2})(.*)$/);
    const invalidSuffix =
        match &&
        match[2] &&
        (!match[2].startsWith("T") || !Number.isFinite(Date.parse(rawDate)));
    if (!match || invalidSuffix) {
        throw new TypeError("La fecha debe tener formato YYYY-MM-DD.");
    }

    const isoDate = match[1];
    const parsedDate = new Date(`${isoDate}T00:00:00.000Z`);
    if (
        !Number.isFinite(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== isoDate
    ) {
        throw new TypeError("La fecha debe tener formato YYYY-MM-DD.");
    }

    return isoDate;
}

export function requireIsoDate(value, field = "La fecha") {
    const isoDate = toIsoDateOrNull(value);
    if (!isoDate) {
        throw new TypeError(`${field} es obligatoria y debe tener formato YYYY-MM-DD.`);
    }
    return isoDate;
}

export function toCleanText(value, fallback = "") {
    return String(value ?? fallback)
        .trim()
        .replace(/\s+/g, " ");
}

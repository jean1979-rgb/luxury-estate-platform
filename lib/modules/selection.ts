import {
  MODULE_CATEGORIES,
  isModuleCategory,
  type ModuleCategory,
} from "@/lib/modules/config";

export class ModuleSelectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ModuleSelectionError";
  }
}

export function validateModuleSelection(
  value: unknown
): ModuleCategory[] {
  if (!Array.isArray(value)) {
    throw new ModuleSelectionError(
      "Selecciona los modulos de tu interes."
    );
  }

  if (
    value.length < 1 ||
    value.length > MODULE_CATEGORIES.length
  ) {
    throw new ModuleSelectionError(
      "Selecciona entre uno y siete modulos."
    );
  }

  const selected = new Set<ModuleCategory>();

  for (const category of value) {
    if (!isModuleCategory(category)) {
      throw new ModuleSelectionError(
        "La seleccion contiene un modulo no valido."
      );
    }

    if (selected.has(category)) {
      throw new ModuleSelectionError(
        "La seleccion contiene modulos duplicados."
      );
    }

    selected.add(category);
  }

  return MODULE_CATEGORIES.filter(
    category => selected.has(category)
  );
}

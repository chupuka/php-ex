import snapshot from "@/app/static/catalog.generated.json";

/**
 * Общедоступный справочник курса (100 задач, 8 модулей, названия экранов теории).
 * Снимок лежит в бандле — чтение синхронное, без БД и без сети. Это НЕ progressing
 * пользователя: он подгружается отдельным лёгким запросом.
 */
export interface StaticTask {
  id: number;
  title: string;
  module: string;
  difficulty: number;
  description: string;
  startedCount: number;
  solvedCount: number;
}

export interface StaticTheoryScreen {
  id: number;
  idx: number;
  title: string;
  bodyMd: string;
  exampleCode: string;
}

export interface StaticModule {
  slug: string;
  title: string;
  theory: StaticTheoryScreen[];
}

interface Snapshot {
  generatedAt: string;
  version: number;
  tasks: StaticTask[];
  modules: StaticModule[];
}

const data = snapshot as Snapshot;

export const STATIC_TASKS: readonly StaticTask[] = data.tasks;
export const STATIC_MODULES: readonly StaticModule[] = data.modules;
export const CATALOG_GENERATED_AT = data.generatedAt;
export const CATALOG_VERSION = data.version;

export function getModule(slug: string): StaticModule | undefined {
  return STATIC_MODULES.find((module) => module.slug === slug);
}

export function getTheoryScreens(slug: string): StaticTheoryScreen[] {
  return getModule(slug)?.theory ?? [];
}

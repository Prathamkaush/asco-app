import { useStore } from '../stores/store';
import { moduleLabels as builtinLabels } from '../components/ui';
export function useCatalog() {
  const catalog = useStore((s) => s.catalog);
  return {
    ...catalog,
    modules: catalog.moduleDefinitions.map((m) => m.key),
    moduleLabels: {
      ...Object.fromEntries(catalog.moduleDefinitions.map((m) => [m.key, m.name])),
      ...builtinLabels,
    },
  };
}

import type {
  PluginDefinition,
  PluginExtend,
  QuillPlugin,
  QuillPluginFactory,
} from "./types.js";

const EMPTY = Object.freeze({});

function createFactory<C extends object>(
  build: (config: C) => PluginDefinition,
  defaultConfig: C,
  extendsPlugin: string | undefined,
): QuillPluginFactory<C> {
  const make = (config: C): QuillPlugin<C> => ({
    definition: build(config),
    config,
    ...(extendsPlugin === undefined ? {} : { extendsPlugin }),
  });

  const factory = ((config?: Partial<C>): QuillPlugin<C> =>
    make(
      Object.assign({}, defaultConfig, config) as C,
    )) as QuillPluginFactory<C>;

  const configure = (config: Partial<C>): QuillPluginFactory<C> =>
    createFactory(
      build,
      Object.assign({}, defaultConfig, config) as C,
      extendsPlugin,
    );

  const extend = <C2 extends object = C>(
    overrides: PluginExtend<C2>,
  ): QuillPluginFactory<C2> => {
    const parent = (): PluginDefinition => build(defaultConfig);
    const buildExtended = (_config: C2): PluginDefinition => {
      const definition = parent();
      return {
        ...definition,
        ...overrides(() => definition),
      } as PluginDefinition;
    };
    return createFactory(buildExtended, {} as C2, buildExtended({} as C2).name);
  };

  return Object.assign(factory, { configure, extend });
}

/**
 * `Spec §5` — wraps a plugin definition in a factory with `.configure()` and `.extend()`.
 * Both return a **new** factory; the receiver and its config are never mutated.
 */
export function definePlugin<C extends object = Record<string, never>>(
  build: (config: C) => PluginDefinition,
  defaultConfig: C = EMPTY as C,
): QuillPluginFactory<C> {
  return createFactory(build, defaultConfig, undefined);
}

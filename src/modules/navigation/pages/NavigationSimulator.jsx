import { useCallback, useEffect, useId, useState } from "react";
import PageTabs from "../../../shared/components/PageTabs";
import { useSnackbar } from "../../../shared/components/Snackbar";
import PageContainer from "../../../shared/pages/PageContainer";
import {
  downloadFile,
  sanitizeFilename,
} from "../../../shared/utils/downloadFile";
import {
  applicationsService,
  usersService,
} from "../../administration/services/catalogServices";
import NavigationComparisonWorkspace from "../components/NavigationComparisonWorkspace";
import NavigationSimulationPane from "../components/NavigationSimulationPane";
import useNavigationSimulationSlot from "../hooks/useNavigationSimulationSlot";
import {
  buildNavigationComparisonExport,
  formatNavigationComparisonText,
} from "../utils/navigationComparisonModel";
import {
  buildNavigationSimulationExport,
  formatNavigationSimulationText,
} from "../utils/navigationSimulationModel";
import "./NavigationSimulator.css";

const TABS = [
  { id: "simulator", label: "Simulador" },
  { id: "comparison", label: "Comparador" },
];

export default function NavigationSimulator() {
  const snackbar = useSnackbar();
  const [view, setView] = useState("simulator");
  const tabIdPrefix = useId();
  const [applicationsState, setApplicationsState] = useState({
    data: [],
    loading: true,
    error: null,
  });
  const [usersState, setUsersState] = useState({
    data: [],
    loading: true,
    error: null,
  });
  const applications = applicationsState.data;
  const users = usersState.data;
  const simulatorSlot = useNavigationSimulationSlot(applications);
  const comparisonSlotA = useNavigationSimulationSlot(applications);
  const comparisonSlotB = useNavigationSimulationSlot(applications);

  useEffect(() => {
    let active = true;
    applicationsService
      .getAll()
      .then((data) => {
        if (active) setApplicationsState({ data, loading: false, error: null });
      })
      .catch((error) => {
        if (active) setApplicationsState({ data: [], loading: false, error });
      });
    usersService
      .getAll()
      .then((data) => {
        if (active) setUsersState({ data, loading: false, error: null });
      })
      .catch((error) => {
        if (active) setUsersState({ data: [], loading: false, error });
      });
    return () => {
      active = false;
    };
  }, []);

  const copyValue = useCallback(
    async (label, value) => {
      try {
        if (!navigator.clipboard?.writeText) {
          throw new Error("El navegador no permite copiar al portapapeles.");
        }
        await navigator.clipboard.writeText(String(value));
        snackbar.success("Copiado", `${label} se copió al portapapeles.`);
      } catch (error) {
        snackbar.error("No se pudo copiar", error.message);
      }
    },
    [snackbar],
  );

  const exportResult = useCallback(
    (format, simulationA, simulationB, comparison) => {
      try {
        const isComparison = Boolean(simulationB && comparison);
        const content =
          format === "json"
            ? JSON.stringify(
                isComparison
                  ? buildNavigationComparisonExport(
                      simulationA,
                      simulationB,
                      comparison,
                    )
                  : buildNavigationSimulationExport(simulationA),
                null,
                2,
              )
            : isComparison
              ? formatNavigationComparisonText(
                  simulationA,
                  simulationB,
                  comparison,
                )
              : formatNavigationSimulationText(simulationA);
        const prefix = isComparison
          ? "comparacion-navegacion"
          : "simulacion-navegacion";
        const subjectId = isComparison
          ? `${simulationA.subjectId}-vs-${simulationB.subjectId}`
          : simulationA.subjectId;
        const filename = `${prefix}-${sanitizeFilename(subjectId)}.${format === "json" ? "json" : "txt"}`;
        downloadFile(
          filename,
          content,
          format === "json"
            ? "application/json;charset=utf-8"
            : "text/plain;charset=utf-8",
        );
        snackbar.success("Exportación lista", `Se descargó ${filename}.`);
      } catch (error) {
        snackbar.error("No se pudo exportar", error.message);
      }
    },
    [snackbar],
  );

  const catalogErrors = [
    applicationsState.error && {
      label: "aplicaciones",
      error: applicationsState.error,
    },
    usersState.error && { label: "usuarios", error: usersState.error },
  ].filter(Boolean);

  const catalogsLoading = applicationsState.loading || usersState.loading;

  return (
    <PageContainer>
      <div className="navigation-simulator">
        <header className="navigation-simulator__page-header">
          <div>
            <h1>Simulador y comparador de navegación</h1>
            {/* <p>
              Previsualiza y compara los menús calculados por el servidor para
              usuarios o roles, sin impersonar ni cambiar la sesión actual.
            </p> */}
          </div>
        </header>

        {/* <div className="navigation-simulator__notice" role="note">
          Vista de solo lectura. Las rutas se muestran como datos y no realizan
          navegación ni modifican permisos.
        </div> */}

        {catalogErrors.map(({ label, error }) => (
          <div className="navigation-simulator__error" role="alert" key={label}>
            <strong>No se pudo cargar el catálogo de {label}.</strong>
            <span>{error.message}</span>
          </div>
        ))}
        {catalogsLoading && (
          <p className="navigation-simulator__loading" role="status">
            Cargando catálogos de usuarios y aplicaciones...
          </p>
        )}

        <PageTabs
          tabs={TABS}
          activeTab={view}
          onChange={setView}
          idPrefix={tabIdPrefix}
        />

        <section
          id={`${tabIdPrefix}-panel`}
          role="tabpanel"
          aria-labelledby={`${tabIdPrefix}-tab-${view}`}
        >
          <div
            className="navigation-simulator__view"
            hidden={view !== "simulator"}
          >
            <NavigationSimulationPane
              idPrefix="navigation-simulator"
              title="Simulador de navegación"
              description="Consulta el menú calculado para un usuario o un rol de una aplicación."
              slot={simulatorSlot}
              users={users}
              applications={applications}
              onCopy={copyValue}
              onExport={exportResult}
            />
          </div>

          <div
            className="navigation-simulator__view"
            hidden={view !== "comparison"}
          >
            <NavigationComparisonWorkspace
              slotA={comparisonSlotA}
              slotB={comparisonSlotB}
              users={users}
              applications={applications}
              onCopy={copyValue}
              onExport={exportResult}
            />
          </div>
        </section>
      </div>
    </PageContainer>
  );
}

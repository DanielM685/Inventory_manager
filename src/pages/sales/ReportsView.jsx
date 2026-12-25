import { useReports } from '../../hooks/useReports'
import ReportSummary from '../../components/ReportSummary'
import ReportRankings from '../../components/ReportRankings'
import Alert from '../../components/Alert'
import ListSkeleton from '../../components/ListSkeleton'
import { FIELD, HINT, LABEL, SECTION_TITLE } from '../../components/styles'

function ReportsView() {
  const reports = useReports()

  return (
    <section aria-labelledby="reportes" className="flex flex-col gap-8">
      <div>
        <h2 id="reportes" className={`mb-4 ${SECTION_TITLE}`}>
          Reportes
        </h2>
        <div className="flex flex-wrap items-end gap-4">
          <label className={`${LABEL} w-44`}>
            Desde
            <input
              type="date"
              value={reports.from}
              onChange={(e) => reports.setFrom(e.target.value)}
              className={FIELD}
            />
          </label>
          <label className={`${LABEL} w-44`}>
            Hasta
            <input
              type="date"
              value={reports.to}
              onChange={(e) => reports.setTo(e.target.value)}
              className={FIELD}
            />
          </label>
          <p className={`pb-2.5 ${HINT}`}>Deja los campos vacíos para ver todo el historial.</p>
        </div>
      </div>

      {reports.error ? (
        <Alert type="error">{reports.error}</Alert>
      ) : reports.loading || !reports.summary ? (
        <ListSkeleton rows={8} label="Cargando reportes..." />
      ) : (
        <>
          <ReportSummary summary={reports.summary} />
          <ReportRankings
            procedureMetric={reports.procedureMetric}
            onProcedureMetricChange={reports.setProcedureMetric}
            topProcedures={reports.topProcedures}
            loadingProcedures={reports.loadingProcedures}
            supplyMetric={reports.supplyMetric}
            onSupplyMetricChange={reports.setSupplyMetric}
            supplyUsage={reports.supplyUsage}
            loadingSupplies={reports.loadingSupplies}
            productMetric={reports.productMetric}
            onProductMetricChange={reports.setProductMetric}
            topProducts={reports.topProducts}
            loadingProducts={reports.loadingProducts}
          />
        </>
      )}
    </section>
  )
}

export default ReportsView

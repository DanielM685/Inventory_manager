import { useSalesReports } from '../../hooks/useSalesReports'
import SalesReports from '../../components/SalesReports'
import Alert from '../../components/Alert'
import { SECTION_TITLE } from '../../components/styles'

function ReportsView() {
  const reports = useSalesReports()

  return (
    <section aria-labelledby="reportes">
      <h2 id="reportes" className={`mb-4 ${SECTION_TITLE}`}>
        Reportes
      </h2>
      {reports.error && (
        <div className="mb-4">
          <Alert type="error">{reports.error}</Alert>
        </div>
      )}
      <SalesReports
        from={reports.from}
        to={reports.to}
        onFromChange={reports.setFrom}
        onToChange={reports.setTo}
        metric={reports.metric}
        onMetricChange={reports.setMetric}
        summary={reports.summary}
        topProducts={reports.topProducts}
        loading={reports.loading}
      />
    </section>
  )
}

export default ReportsView

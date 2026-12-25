import { EMPTY, SECTION_TITLE } from '../../components/styles'

function ProceduresView() {
  return (
    <section aria-labelledby="vista-procedimientos">
      <h2 id="vista-procedimientos" className={SECTION_TITLE}>
        Procedimientos
      </h2>
      <p className={`mt-2 ${EMPTY}`}>
        Aquí podrás registrar procedimientos y consultar su historial.
      </p>
    </section>
  )
}

export default ProceduresView

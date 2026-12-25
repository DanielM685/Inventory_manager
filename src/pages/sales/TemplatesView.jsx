import { EMPTY, SECTION_TITLE } from '../../components/styles'

function TemplatesView() {
  return (
    <section aria-labelledby="vista-frecuentes">
      <h2 id="vista-frecuentes" className={SECTION_TITLE}>
        Procedimientos frecuentes
      </h2>
      <p className={`mt-2 ${EMPTY}`}>
        Aquí podrás guardar los procedimientos que más haces, con sus insumos habituales.
      </p>
    </section>
  )
}

export default TemplatesView

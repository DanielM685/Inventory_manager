import { useCallback, useEffect, useRef, useState } from 'react'
import * as productService from '../services/productService'

export function useProducts() {
  const [products, setProducts] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)
  const requestIdRef = useRef(0)

  const load = useCallback(
    async (term) => {
      const effectiveTerm = term ?? searchTerm
      const requestId = ++requestIdRef.current
      setLoading(true)
      setError(null)
      const result = effectiveTerm
        ? await productService.search(effectiveTerm)
        : await productService.getAll()

      if (requestId !== requestIdRef.current) return

      if (result.success) {
        setProducts(result.data)
      } else {
        setError(result.message)
      }
      setLoading(false)
    },
    [searchTerm]
  )

  useEffect(() => {
    let active = true
    const requestId = ++requestIdRef.current

    productService.getAll().then((result) => {
      if (!active || requestId !== requestIdRef.current) return
      if (result.success) {
        setProducts(result.data)
      } else {
        setError(result.message)
      }
      setLoading(false)
    })

    return () => {
      active = false
    }
  }, [])

  const search = useCallback(
    (term) => {
      setSearchTerm(term)
      load(term)
    },
    [load]
  )

  const createProduct = useCallback(
    async (payload) => {
      setSubmitting(true)
      setError(null)
      setSuccessMessage(null)
      const result = await productService.create(payload)
      setSubmitting(false)

      if (result.success) {
        setSuccessMessage(`Producto "${result.data.name}" creado correctamente.`)
        await load()
        return true
      }
      setError(result.message)
      return false
    },
    [load]
  )

  const updateProduct = useCallback(
    async (id, payload) => {
      setSubmitting(true)
      setError(null)
      setSuccessMessage(null)
      const result = await productService.update(id, payload)
      setSubmitting(false)

      if (result.success) {
        setSuccessMessage(`Producto "${result.data.name}" actualizado correctamente.`)
        await load()
        return true
      }
      setError(result.message)
      return false
    },
    [load]
  )

  const removeProduct = useCallback(
    async (id, name) => {
      setSubmitting(true)
      setError(null)
      setSuccessMessage(null)
      const result = await productService.remove(id)
      setSubmitting(false)

      if (result.success) {
        setSuccessMessage(
          name ? `Producto "${name}" eliminado correctamente.` : 'Producto eliminado correctamente.'
        )
        await load()
        return true
      }
      setError(result.message)
      return false
    },
    [load]
  )

  return {
    products,
    loading,
    submitting,
    error,
    successMessage,
    searchTerm,
    search,
    createProduct,
    updateProduct,
    removeProduct,
    refresh: load
  }
}

import React, { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Globe, ChevronDown } from 'lucide-react'

export default function GoogleTranslate({ className = '' }) {
  const [currentLang, setCurrentLang] = useState('pt')

  useEffect(() => {
    // 1. Inicializa script do Google Translate se não existir
    if (!document.getElementById('google-translate-script')) {
      const script = document.createElement('script')
      script.id = 'google-translate-script'
      script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit'
      script.async = true
      document.body.appendChild(script)

      window.googleTranslateElementInit = () => {
        try {
          if (window.google && window.google.translate) {
            new window.google.translate.TranslateElement(
              {
                pageLanguage: 'pt',
                includedLanguages: 'pt,es',
                autoDisplay: false,
                layout: window.google.translate.TranslateElement.InlineLayout.SIMPLE
              },
              'google_translate_element'
            )
          }
        } catch (e) {
          console.warn('Google Translate Init Error:', e)
        }
      }
    }

    // 2. Detecta idioma atual do cookie 'googtrans'
    const getLangFromCookie = () => {
      const match = document.cookie.match(/googtrans=\/([^/]+)\/([^;]+)/)
      if (match && match[2]) {
        return match[2]
      }
      return 'pt'
    }

    setCurrentLang(getLangFromCookie())

    // 3. Limpeza ativa de qualquer banner ou deslocamento de topo injetado pelo Google Translate
    const cleanupGoogleBanner = () => {
      if (document.body.style.top && document.body.style.top !== '0px') {
        document.body.style.top = '0px'
      }
      if (document.body.style.position && document.body.style.position !== 'static') {
        document.body.style.position = 'static'
      }
      const bannerFrames = document.querySelectorAll('.goog-te-banner-frame, iframe[class*="VIpgJd"], .skiptranslate:not(.notranslate)')
      bannerFrames.forEach(frame => {
        if (!frame.closest('.notranslate')) {
          frame.style.setProperty('display', 'none', 'important')
          frame.style.setProperty('visibility', 'hidden', 'important')
          frame.style.setProperty('height', '0px', 'important')
        }
      })
    }

    const intervalId = setInterval(cleanupGoogleBanner, 300)

    const observer = new MutationObserver(() => {
      cleanupGoogleBanner()
    })
    observer.observe(document.body, { attributes: true, childList: true, subtree: false })

    return () => {
      clearInterval(intervalId)
      observer.disconnect()
    }
  }, [])

  const changeLanguage = (lang) => {
    setCurrentLang(lang)
    const cookieValue = `/pt/${lang}`
    
    // Configura o cookie do Google Translate
    document.cookie = `googtrans=${cookieValue}; path=/;`
    document.cookie = `googtrans=${cookieValue}; path=/; domain=${window.location.hostname};`

    // Procura o select oculto do Google Translate
    const select = document.querySelector('.goog-te-combo')
    if (select) {
      select.value = lang
      select.dispatchEvent(new Event('change'))
    } else {
      window.location.reload()
    }
  }

  return (
    <div className={`inline-flex items-center notranslate ${className}`}>
      {/* Elemento oculto do Google Translate */}
      <div id="google_translate_element" style={{ display: 'none' }} />

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="gap-2 px-3 h-9 rounded-full border border-slate-200 bg-white/90 hover:bg-slate-100 shadow-sm text-xs font-bold text-slate-700 transition-all cursor-pointer"
            title="Alterar idioma / Cambiar idioma"
          >
            <Globe className="w-3.5 h-3.5 text-[#5C7362]" />
            <span className="flex items-center gap-1.5">
              <span>{currentLang === 'es' ? '🇵🇾' : '🇧🇷'}</span>
              <span>{currentLang === 'es' ? 'ES' : 'PT'}</span>
            </span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44 rounded-2xl shadow-xl border border-slate-100 bg-white p-1.5 z-50">
          <DropdownMenuItem
            onClick={() => changeLanguage('pt')}
            className={`gap-2.5 cursor-pointer font-semibold text-xs py-2.5 px-3 rounded-xl transition-colors ${
              currentLang === 'pt' ? 'bg-[#5C7362]/10 text-[#5C7362]' : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span className="text-base">🇧🇷</span>
            <div className="flex flex-col">
              <span>Português</span>
              <span className="text-[10px] text-slate-400 font-normal">Brasil</span>
            </div>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => changeLanguage('es')}
            className={`gap-2.5 cursor-pointer font-semibold text-xs py-2.5 px-3 rounded-xl transition-colors ${
              currentLang === 'es' ? 'bg-[#5C7362]/10 text-[#5C7362]' : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span className="text-base">🇵🇾</span>
            <div className="flex flex-col">
              <span>Español</span>
              <span className="text-[10px] text-slate-400 font-normal">Paraguay</span>
            </div>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

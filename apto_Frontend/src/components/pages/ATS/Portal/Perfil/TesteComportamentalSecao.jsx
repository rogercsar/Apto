import React from 'react';
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { InfoIcon } from "lucide-react";

export const ADJETIVOS = [
  "Pacato", "Simpático", "Temeroso", "Convincente", "Resoluto",
  "Franco / Direto", "Satisfeito", "Amável", "Egocêntrico", "Respeitoso",
  "Equilibrado", "Obediente", "Consciencioso", "Sério", "Empolgante",
  "Cheio de Iniciativa", "Alegre", "Ousado", "Diplomático", "Prestativo",
  "Estimado", "Flexível", "Cuidadoso", "Justo", "Paciente",
  "Leal", "Versátil", "Vigoroso", "Bondoso", "Obstinado",
  "Solidário", "Popular", "Indiferente", "Audaz", "Auto-confiante",
  "Aventureiro", "Discreto", "Persistente", "Sociável", "Calmo",
  "Eloquente", "Generoso", "Tranquilo", "Convencional", "Educado",
  "Sentimental", "Consistente", "Corajoso", "Carinhoso / Gentil", "Impetuoso",
  "Preocupado", "Perseverante", "Compreensivo", "Competitivo", "Tímido",
  "Exigente", "Influente", "Cativante", "Moderado / Humilde", "Dinâmico",
  "Persuasivo", "Correto", "Zeloso / Atencioso", "Agradável", "Bem humorado",
  "Decidido", "Na moda", "Afável", "Passivo", "Responsivo",
  "Tolerante", "Organizado / Limpo", "Confiante nos outros", "Benquisto", "Confuso",
  "Descontraído", "Polido", "Egoísta", "Dócil", "Cínico",
  "Culto", "Despretensioso", "Atraente", "Despreocupado", "Meticuloso",
  "Dominante", "Fora de série", "Bom companheiro", "Sofisticado", "Caridoso",
  "Animado", "Espirituoso", "Austero", "Metódico", "Autêntico",
  "Assertivo", "Altruísta", "Comunicativo", "Criativo", "Seguro"
];

const TesteComportamentalSecao = ({ data, onChange, onInteraction }) => {
  // Inicializa o estado se não existir
  const teste = data || { parte1: [], parte2: [] };
  const parte1Count = teste.parte1?.length || 0;
  const parte2Count = teste.parte2?.length || 0;

  const handleToggle = (parte, adjetivo) => {
    const currentSelections = teste[parte] || [];
    let newSelections;
    
    if (currentSelections.includes(adjetivo)) {
      newSelections = currentSelections.filter(item => item !== adjetivo);
    } else {
      newSelections = [...currentSelections, adjetivo];
    }

    onChange({
      ...teste,
      [parte]: newSelections
    });
    if (onInteraction) onInteraction();
  };

  const renderGrid = (parte) => (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 mt-4">
      {ADJETIVOS.map((adj, index) => {
        const isSelected = (teste[parte] || []).includes(adj);
        const id = `adj-${parte}-${index}`;
        
        return (
          <div 
            key={id} 
            className={`flex items-center space-x-2 p-2 rounded-md transition-all cursor-pointer hover:bg-muted/50 border ${isSelected ? 'border-primary bg-primary/5 shadow-sm' : 'border-slate-200'}`}
            onClick={() => handleToggle(parte, adj)}
          >
            <Checkbox 
              id={id} 
              checked={isSelected}
              onCheckedChange={() => handleToggle(parte, adj)}
              className={`pointer-events-none border-2 ${isSelected ? 'border-primary' : 'border-slate-300'}`}
            />
            <Label 
              htmlFor={id} 
              className={`text-xs font-bold leading-none cursor-pointer overflow-hidden text-ellipsis whitespace-nowrap ${isSelected ? 'text-primary' : 'text-slate-600'}`}
            >
              {adj}
            </Label>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <Alert className="bg-blue-50 border-blue-200 text-blue-800">
        <InfoIcon className="h-4 w-4 text-blue-600" />
        <AlertDescription className="text-sm font-medium">
          Este teste visa identificar suas tendências comportamentais. Responda de forma <strong>espontânea e intuitiva</strong>, evitando análises racionais profundas.
        </AlertDescription>
      </Alert>

      {(parte1Count < 10 || parte2Count < 10) && (
        <Alert className="bg-amber-50 border-amber-200 text-amber-800 border-2">
          <InfoIcon className="h-4 w-4 text-amber-600 animate-pulse" />
          <AlertDescription className="text-sm font-medium">
            <strong>Atenção:</strong> Você precisa selecionar no mínimo <strong>10 itens</strong> em cada seção para poder salvar. 
            Faltam {parte1Count < 10 ? 10 - parte1Count : 0} em Expectativa do Ambiente e {parte2Count < 10 ? 10 - parte2Count : 0} em Autoimagem Real.
          </AlertDescription>
        </Alert>
      )}

      {/* PARTE 1 */}
      <Card className="border-none shadow-sm bg-muted/20">
        <CardHeader className="pb-2">
          <div className="flex justify-between items-center">
            <CardTitle className="text-lg font-bold flex items-center gap-2">
              <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs">1</span>
              Parte 1: Expectativa do Ambiente
            </CardTitle>
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">PAT Perfil | 1 de 2</span>
          </div>
          <CardDescription className="text-sm">
            Marque com um (X) as qualidades que as pessoas ao seu redor desejam que você tenha, independentemente de você possuir ou não essas qualidades.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {renderGrid('parte1')}
          <div className="mt-4 flex justify-between items-center text-xs">
            <span className={`font-semibold ${parte1Count < 10 ? 'text-amber-600' : 'text-green-600'}`}>
              {parte1Count < 10 ? `Selecione no mínimo mais ${10 - parte1Count} item(ns)` : 'Mínimo de 10 itens atingido!'}
            </span>
            <span className="text-[10px] text-muted-foreground italic font-medium">
              {parte1Count} termos selecionados
            </span>
          </div>
        </CardContent>
      </Card>

      {/* PARTE 2 */}
      <Card className="border-none shadow-sm bg-muted/20">
        <CardHeader className="pb-2">
          <div className="flex justify-between items-center">
            <CardTitle className="text-lg font-bold flex items-center gap-2">
              <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs">2</span>
              Parte 2: Autoimagem Real
            </CardTitle>
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">PAT Perfil | 2 de 2</span>
          </div>
          <CardDescription className="text-sm">
            Marque com um (X) todos os adjetivos que descrevem você, da maneira como você realmente é hoje.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {renderGrid('parte2')}
          <div className="mt-4 flex justify-between items-center text-xs">
            <span className={`font-semibold ${parte2Count < 10 ? 'text-amber-600' : 'text-green-600'}`}>
              {parte2Count < 10 ? `Selecione no mínimo mais ${10 - parte2Count} item(ns)` : 'Mínimo de 10 itens atingido!'}
            </span>
            <span className="text-[10px] text-muted-foreground italic font-medium">
              {parte2Count} termos selecionados
            </span>
          </div>
        </CardContent>
      </Card>

      {/* FOOTER */}
      <div className="flex flex-col items-center justify-center pt-8 pb-4 border-t border-dashed">
        <div className="text-xl font-black italic text-primary/40 tracking-tighter mb-1">DISC</div>
        <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-[0.2em]">Mapeamento de Perfil Comportamental</div>
        <p className="text-[10px] text-muted-foreground mt-4 text-center max-w-md">
          Nota: Os resultados deste teste são confidenciais e utilizados apenas para fins de mapeamento comportamental no processo seletivo.
        </p>
      </div>
    </div>
  );
};

export default TesteComportamentalSecao;

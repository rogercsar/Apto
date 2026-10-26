import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export function JobInfoCard({ icon: Icon, title, content, prose = false, iconColor = 'text-[#5C7362]' }) {
  return (
    <Card className="rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <CardHeader className="bg-slate-50 border-b border-slate-200 py-6">
        <CardTitle className="text-lg font-black flex items-center gap-2 text-slate-800">
          <Icon className={`w-5 h-5 ${iconColor}`} />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-8">
        {prose ? (
          <div className="prose prose-slate prose-lg max-w-none text-slate-600 leading-relaxed whitespace-pre-line font-medium">
            {content}
          </div>
        ) : (
          <p className="text-slate-600 leading-relaxed whitespace-pre-line font-medium">{content}</p>
        )}
      </CardContent>
    </Card>
  )
}

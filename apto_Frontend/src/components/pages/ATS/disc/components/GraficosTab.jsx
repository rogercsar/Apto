import React, { useState, useMemo } from 'react';
import { 
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, 
  ResponsiveContainer, Tooltip, Legend,
  Bar, BarChart, Line, LineChart, Scatter, ScatterChart, XAxis, YAxis, CartesianGrid
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Zap, Hexagon, BarChart3, LineChart as LineChartIcon, Activity } from 'lucide-react';
import { DISC_CONFIG } from '../constants';

export default function GraficosTab({ stats }) {
  const [chartType, setChartType] = useState('radar'); // 'radar' | 'bar' | 'line' | 'scatter'

  const radarData = useMemo(() => {
    if (!stats) return [];
    return stats.factors.map(f => ({
      subject: f.label,
      natural: f.percNat,
      adaptado: f.percAdapt
    }));
  }, [stats]);

  if (!stats) return null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="lg:col-span-2 border-none shadow-sm flex flex-col min-h-[450px]">
        <CardHeader className="bg-white border-b border-slate-50 flex flex-row items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <Zap className="w-5 h-5 text-[#1D1347]" />
            Visualização do Perfil DISC
          </CardTitle>
          <div className="flex bg-slate-100 p-1 rounded-lg">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => setChartType('radar')}
              className={`h-8 w-8 p-0 rounded-md transition-all ${chartType === 'radar' ? 'bg-white shadow-sm text-[#1D1347]' : 'text-slate-400 hover:text-slate-600'}`}
              title="Radar"
            >
              <Hexagon className="w-4 h-4" />
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => setChartType('bar')}
              className={`h-8 w-8 p-0 rounded-md transition-all ${chartType === 'bar' ? 'bg-white shadow-sm text-[#1D1347]' : 'text-slate-400 hover:text-slate-600'}`}
              title="Barras"
            >
              <BarChart3 className="w-4 h-4" />
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => setChartType('line')}
              className={`h-8 w-8 p-0 rounded-md transition-all ${chartType === 'line' ? 'bg-white shadow-sm text-[#1D1347]' : 'text-slate-400 hover:text-slate-600'}`}
              title="Linhas"
            >
              <LineChartIcon className="w-4 h-4" />
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => setChartType('scatter')}
              className={`h-8 w-8 p-0 rounded-md transition-all ${chartType === 'scatter' ? 'bg-white shadow-sm text-[#1D1347]' : 'text-slate-400 hover:text-slate-600'}`}
              title="Dispersão"
            >
              <Activity className="w-4 h-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="flex-1 pt-6 min-h-[350px]">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'radar' ? (
              <RadarChart cx="50%" cy="50%" outerRadius="80%" data={radarData}>
                <PolarGrid stroke="#E2E8F0" />
                <PolarAngleAxis dataKey="subject" tick={{ fill: '#64748B', fontSize: 12, fontWeight: 'bold' }} />
                <PolarRadiusAxis angle={30} domain={[0, 50]} tick={false} axisLine={false} />
                <Radar
                  name="Natural"
                  dataKey="natural"
                  stroke="#1D1347"
                  fill="#1D1347"
                  fillOpacity={0.5}
                />
                <Radar
                  name="Adaptado"
                  dataKey="adaptado"
                  stroke="#B4FD10"
                  fill="#B4FD10"
                  fillOpacity={0.5}
                />
                <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                <Legend verticalAlign="bottom" height={36}/>
              </RadarChart>
            ) : chartType === 'bar' ? (
              <BarChart data={radarData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="subject" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 12, fontWeight: 'bold' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11 }} />
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  cursor={{ fill: '#F8FAFC' }}
                />
                <Legend verticalAlign="bottom" height={36}/>
                <Bar name="Natural" dataKey="natural" fill="#1D1347" radius={[4, 4, 0, 0]} barSize={30} />
                <Bar name="Adaptado" dataKey="adaptado" fill="#B4FD10" radius={[4, 4, 0, 0]} barSize={30} />
              </BarChart>
            ) : chartType === 'line' ? (
              <LineChart data={radarData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="subject" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 12, fontWeight: 'bold' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11 }} />
                <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                <Legend verticalAlign="bottom" height={36}/>
                <Line type="monotone" name="Natural" dataKey="natural" stroke="#1D1347" strokeWidth={3} dot={{ r: 6, fill: '#1D1347', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 8 }} />
                <Line type="monotone" name="Adaptado" dataKey="adaptado" stroke="#B4FD10" strokeWidth={3} dot={{ r: 6, fill: '#B4FD10', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 8 }} />
              </LineChart>
            ) : (
              <ScatterChart data={radarData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="subject" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 12, fontWeight: 'bold' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11 }} />
                <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} cursor={{ strokeDasharray: '3 3' }} />
                <Legend verticalAlign="bottom" height={36}/>
                <Scatter name="Natural" dataKey="natural" fill="#1D1347" shape="circle" line={{ stroke: '#1D1347', strokeWidth: 1, strokeDasharray: '5 5' }} />
                <Scatter name="Adaptado" dataKey="adaptado" fill="#B4FD10" shape="circle" line={{ stroke: '#B4FD10', strokeWidth: 1, strokeDasharray: '5 5' }} />
              </ScatterChart>
            )}
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {stats.factors.map(f => (
          <Card key={f.key} className="border-none shadow-sm">
            <CardContent className="pt-6">
              <div className="flex justify-between items-center mb-2">
                <span className="font-bold text-slate-700">{f.label}</span>
                <span className="text-xs font-black" style={{ color: DISC_CONFIG[f.key].color }}>{f.percNat}%</span>
              </div>
              <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                <div className="h-full transition-all duration-1000" style={{ width: `${f.percNat}%`, backgroundColor: DISC_CONFIG[f.key].color }} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

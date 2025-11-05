'use client';
import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

type Currency = 'USD' | 'EUR' | 'GBP';
type Rates = { [key in Currency]?: number };

export default function SettingsPage() {
  const [currencyMode, setCurrencyMode] = useState<'fixed' | 'live'>('live');
  const [fixedRates, setFixedRates] = useState<Rates>({ USD: 32.50, EUR: 35.20, GBP: 41.10 });
  const [liveRates, setLiveRates] = useState<Rates>({});
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (currencyMode === 'live') {
      fetchLiveRates();
    }
  }, [currencyMode]);

  const fetchLiveRates = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('https://api.frankfurter.app/latest?from=TRY&to=USD,EUR,GBP');
      if (!response.ok) throw new Error('Döviz kurları alınamadı.');
      const data = await response.json();
      // API ters kuru veriyor (1 TRY = X USD), bu yüzden 1/X yaparak doğru kuru buluyoruz.
      setLiveRates({
        USD: 1 / data.rates.USD,
        EUR: 1 / data.rates.EUR,
        GBP: 1 / data.rates.GBP,
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Hata",
        description: "Canlı döviz kurları alınırken bir sorun oluştu.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleFixedRateChange = (currency: Currency, value: string) => {
    const rate = parseFloat(value);
    setFixedRates(prev => ({ ...prev, [currency]: isNaN(rate) ? undefined : rate }));
  };

  const handleSaveSettings = () => {
    // Burada ayarları kaydetme mantığı olacak (örn. localStorage veya Firestore).
    // Şimdilik sadece bir bildirim gösteriyoruz.
    toast({
      title: "Ayarlar Kaydedildi",
      description: `Döviz kuru modu "${currencyMode === 'fixed' ? 'Sabit Kur' : 'Canlı Kur'}" olarak ayarlandı.`,
    });
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Ayarlar</h1>
      <Card>
        <CardHeader>
          <CardTitle>Döviz Kuru Ayarları</CardTitle>
          <CardDescription>
            Uygulamada kullanılacak döviz kuru türünü seçin.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <RadioGroup value={currencyMode} onValueChange={(value: 'fixed' | 'live') => setCurrencyMode(value)}>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="fixed" id="r-fixed" />
              <Label htmlFor="r-fixed">Sabit Kur</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="live" id="r-live" />
              <Label htmlFor="r-live">Canlı Kur (API)</Label>
            </div>
          </RadioGroup>

          {currencyMode === 'fixed' && (
            <Card className="bg-muted/40">
              <CardHeader>
                <CardTitle className="text-lg">Sabit Kurları Tanımla</CardTitle>
                <CardDescription>
                  Türk Lirası'nın (TRY) yabancı para birimleri karşısındaki değerini girin.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="usd-fixed">1 Amerikan Doları (USD)</Label>
                    <Input id="usd-fixed" type="number" placeholder="örn. 32.50" value={fixedRates.USD || ''} onChange={(e) => handleFixedRateChange('USD', e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="eur-fixed">1 Euro (EUR)</Label>
                    <Input id="eur-fixed" type="number" placeholder="örn. 35.20" value={fixedRates.EUR || ''} onChange={(e) => handleFixedRateChange('EUR', e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="gbp-fixed">1 İngiliz Sterlini (GBP)</Label>
                    <Input id="gbp-fixed" type="number" placeholder="örn. 41.10" value={fixedRates.GBP || ''} onChange={(e) => handleFixedRateChange('GBP', e.target.value)} />
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {currencyMode === 'live' && (
            <Card className="bg-muted/40">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle className="text-lg">Canlı Kurlar (Frankfurter.app)</CardTitle>
                    <CardDescription>
                        Anlık olarak güncellenen Türk Lirası (TRY) karşılıkları.
                    </CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={fetchLiveRates} disabled={isLoading}>
                  {isLoading ? 'Yenileniyor...' : 'Yenile'}
                </Button>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-16 w-full" />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-4 bg-background rounded-lg">
                      <p className="text-sm text-muted-foreground">Amerikan Doları (USD)</p>
                      <p className="text-2xl font-bold">₺{liveRates.USD?.toFixed(4) || '...'}</p>
                    </div>
                     <div className="p-4 bg-background rounded-lg">
                      <p className="text-sm text-muted-foreground">Euro (EUR)</p>
                      <p className="text-2xl font-bold">₺{liveRates.EUR?.toFixed(4) || '...'}</p>
                    </div>
                     <div className="p-4 bg-background rounded-lg">
                      <p className="text-sm text-muted-foreground">İngiliz Sterlini (GBP)</p>
                      <p className="text-2xl font-bold">₺{liveRates.GBP?.toFixed(4) || '...'}</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <Button onClick={handleSaveSettings}>Ayarları Kaydet</Button>
        </CardContent>
      </Card>
    </div>
  );
}

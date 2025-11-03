import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Ayarlar</h1>
      <Card>
        <CardHeader>
          <CardTitle>Uygulama Ayarları</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">Bu sayfa gelecekteki ayarlar için bir yer tutucudur.</p>
        </CardContent>
      </Card>
    </div>
  );
}

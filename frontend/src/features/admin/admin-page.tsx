import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DocumentsTab } from "./documents-tab"
import { TopicsTab } from "./topics-tab"
import { UsersTab } from "./users-tab"

export default function AdminPage() {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-4xl px-4 py-8">
        <Tabs defaultValue="documents">
          <TabsList>
            <TabsTrigger value="documents">Documentos</TabsTrigger>
            <TabsTrigger value="topics">Temas</TabsTrigger>
            <TabsTrigger value="users">Usuarios</TabsTrigger>
          </TabsList>
          <TabsContent value="documents" className="mt-6"><DocumentsTab /></TabsContent>
          <TabsContent value="topics" className="mt-6"><TopicsTab /></TabsContent>
          <TabsContent value="users" className="mt-6"><UsersTab /></TabsContent>
        </Tabs>
      </div>
    </div>
  )
}

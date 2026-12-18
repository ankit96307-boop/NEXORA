package main

import ( "fmt" "net/http" "os" )

func main() { http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) { fmt.Fprintf(w, "Nexora backend is running!") })

port := os.Getenv("PORT") if port == { port = "8080" } http.ListenAndServe(":"+port, nil)

}

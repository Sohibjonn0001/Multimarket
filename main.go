package main

import (
	"crypto/rand"
	"encoding/json"
	"fmt"
	"net/http"
	"sync"
)

// Структуры данных строго по ТЗ
type User struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	Email        string `json:"email"`
	Password     string `json:"password"`
	Role         string `json:"role"`           // "buyer" или "seller"
	SellerShopID string `json:"sellerShopId"`   // ID магазина или пустая строка
}

type Shop struct {
	ID          string `json:"id"`
	SellerID    string `json:"sellerId"`
	ShopName    string `json:"shopName"`
	Description string `json:"description"`
	Phone       string `json:"phone"`
}

type Product struct {
	ID        string  `json:"id"`
	ShopID    string  `json:"shopId"`
	Name      string  `json:"name"`
	ImageURL  string  `json:"imageUrl"`
	Price     float64 `json:"price"`
	Stock     int     `json:"stock"`
	CreatedAt string  `json:"createdAt"`
}

// Имитация базы данных в оперативной памяти (Thread-safe)
var (
	usersMu sync.RWMutex
	users   = make(map[string]User) // key: Email

	shopsMu sync.RWMutex
	shops   = []Shop{}

	productsMu sync.RWMutex
	products   = []Product{}
)

// Функция для генерации случайных уникальных ID
func generateID(prefix string) string {
	b := make([]byte, 4)
	rand.Read(b)
	return fmt.Sprintf("%s_%x", prefix, b)
}

func main() {
	// Раздача статических файлов фронтенда
	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		http.ServeFile(w, r, "index.html")
	})
	http.HandleFunc("/style.css", func(w http.ResponseWriter, r *http.Request) {
		http.ServeFile(w, r, "style.css")
	})
	http.HandleFunc("/script.js", func(w http.ResponseWriter, r *http.Request) {
		http.ServeFile(w, r, "script.js")
	})

	// API Маршруты
	http.HandleFunc("/api/register", handleRegister)
	http.HandleFunc("/api/login", handleLogin)
	http.HandleFunc("/api/shops", handleShops)
	http.HandleFunc("/api/products", handleProducts)

	fmt.Println("Сервер MultiMarket запущен: http://localhost:8080")
	if err := http.ListenAndServe(":8080", nil); err != nil {
		fmt.Println("Ошибка запуска сервера:", err)
	}
}

// Регистрация пользователей
func handleRegister(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	if r.Method != "POST" {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var u User
	if err := json.NewDecoder(r.Body).Decode(&u); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	usersMu.Lock()
	defer usersMu.Unlock()

	if _, exists := users[u.Email]; exists {
		http.Error(w, "Пользователь с таким Email уже существует", http.StatusBadRequest)
		return
	}

	u.ID = generateID("u")
	u.SellerShopID = "" // Изначально у продавца нет магазина
	users[u.Email] = u

	json.NewEncoder(w).Encode(u)
}

// Авторизация пользователей
func handleLogin(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	if r.Method != "POST" {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var credentials struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&credentials); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	usersMu.RLock()
	user, exists := users[credentials.Email]
	usersMu.RUnlock()

	if !exists || user.Password != credentials.Password {
		http.Error(w, "Неверный Email или пароль", http.StatusUnauthorized)
		return
	}

	json.NewEncoder(w).Encode(user)
}

// Создание и получение магазинов
func handleShops(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	switch r.Method {
	case "GET":
		shopsMu.RLock()
		if shops == nil {
			shops = []Shop{}
		}
		json.NewEncoder(w).Encode(shops)
		shopsMu.RUnlock()
	case "POST":
		var shop Shop
		if err := json.NewDecoder(r.Body).Decode(&shop); err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		shop.ID = generateID("shop")

		shopsMu.Lock()
		shops = append(shops, shop)
		shopsMu.Unlock()

		// Обновляем флаг магазина у пользователя-продавца в памяти сервера
		usersMu.Lock()
		for email, u := range users {
			if u.ID == shop.SellerID {
				u.SellerShopID = shop.ID
				users[email] = u
				break
			}
		}
		usersMu.Unlock()

		json.NewEncoder(w).Encode(shop)
	}
}

// CRUD Товаров
func handleProducts(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	switch r.Method {
	case "GET":
		productsMu.RLock()
		if products == nil {
			products = []Product{}
		}
		json.NewEncoder(w).Encode(products)
		productsMu.RUnlock()

	case "POST":
		var p Product
		if err := json.NewDecoder(r.Body).Decode(&p); err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}

		productsMu.Lock()
		defer productsMu.Unlock()

		if p.ID != "" { // Редактирование существующего товара
			for i, prod := range products {
				if prod.ID == p.ID {
					products[i].Name = p.Name
					products[i].ImageURL = p.ImageURL
					products[i].Price = p.Price
					products[i].Stock = p.Stock
					json.NewEncoder(w).Encode(products[i])
					return
				}
			}
		} else { // Создание нового товара
			p.ID = generateID("p")
			products = append(products, p)
			json.NewEncoder(w).Encode(p)
		}

	case "DELETE":
		id := r.URL.Query().Get("id")
		if id == "" {
			http.Error(w, "Missing id param", http.StatusBadRequest)
			return
		}
		productsMu.Lock()
		for i, p := range products {
			if p.ID == id {
				products = append(products[:i], products[i+1:]...)
				break
			}
		}
		productsMu.Unlock()
		json.NewEncoder(w).Encode(map[string]string{"message": "deleted"})
	}
}
<?php

namespace App\Filament\Resources;

use App\Filament\Resources\PostResource\Pages;
use App\Models\Category;
use App\Models\Post;
use App\Models\Tag;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Support\Str;

class PostResource extends Resource
{
    protected static ?string $model = Post::class;

    protected static ?string $navigationIcon = 'heroicon-o-document-text';

    protected static ?string $navigationLabel = '記事 (News / Blog)';

    protected static ?string $navigationGroup = 'サイトコンテンツ';

    protected static ?int $navigationSort = 20;

    public static function form(Form $form): Form
    {
        return $form
            ->schema([
                Forms\Components\Section::make('基本情報')
                    ->schema([
                        Forms\Components\TextInput::make('title')
                            ->label('タイトル')
                            ->required()
                            ->maxLength(255)
                            ->live(onBlur: true)
                            ->afterStateUpdated(fn (Forms\Set $set, ?string $state) =>
                                $set('slug', Str::slug($state ?? ''))
                            ),

                        Forms\Components\TextInput::make('slug')
                            ->label('スラッグ（URL）')
                            ->required()
                            ->maxLength(255)
                            ->unique(Post::class, 'slug', ignoreRecord: true),

                        Forms\Components\Grid::make(3)->schema([
                            Forms\Components\Select::make('type')
                                ->label('種別')
                                ->options([
                                    'news'     => 'NEWS（先生の活動）',
                                    'blog'     => 'Blog（学生ブログ）',
                                    'activity' => '活動報告',
                                    'admission'=> '入ゼミ情報',
                                ])
                                ->required()
                                ->default('news')
                                ->live(),

                            Forms\Components\Select::make('status')
                                ->label('ステータス')
                                ->options([
                                    'draft'     => '下書き',
                                    'published' => '公開',
                                ])
                                ->required()
                                ->default('draft'),

                            Forms\Components\DateTimePicker::make('published_at')
                                ->label('公開日時')
                                ->nullable(),
                        ]),

                        Forms\Components\Select::make('cohort_id')
                            ->label('期 (Blog のみ)')
                            ->relationship('cohort', 'generation')
                            ->getOptionLabelFromRecordUsing(fn ($record) => "{$record->generation}期")
                            ->searchable()
                            ->preload()
                            ->nullable()
                            ->helperText('ブログ記事に紐づける期。ゼミ生と共通の「期」マスタから選択。空欄なら「全員」タブのみに表示。')
                            ->visible(fn (Forms\Get $get) => $get('type') === 'blog'),

                        Forms\Components\Hidden::make('pinned_at'),

                        Forms\Components\Toggle::make('is_pinned')
                            ->label('📌 ピン留め')
                            ->helperText('一覧の最上部に固定表示します（最大3件まで）。')
                            ->dehydrated(false)
                            ->afterStateHydrated(function (Forms\Components\Toggle $component, $record) {
                                $component->state($record !== null && $record->pinned_at !== null);
                            })
                            ->afterStateUpdated(function (bool $state, Forms\Set $set, Forms\Get $get) {
                                if ($state) {
                                    if (! $get('pinned_at')) {
                                        $set('pinned_at', now());
                                    }
                                } else {
                                    $set('pinned_at', null);
                                }
                            })
                            ->rules([
                                function (?Post $record) {
                                    return function (string $attribute, $value, \Closure $fail) use ($record) {
                                        if (! $value) {
                                            return;
                                        }
                                        $query = Post::whereNotNull('pinned_at');
                                        if ($record) {
                                            $query->where('id', '!=', $record->id);
                                        }
                                        if ($query->count() >= 3) {
                                            $fail('ピン留めは最大3件までです。他の記事のピンを外してから設定してください。');
                                        }
                                    };
                                },
                            ])
                            ->live(),
                    ])
                    ->columnSpan(2),

                Forms\Components\Section::make('分類・設定')
                    ->schema([
                        Forms\Components\Select::make('author_id')
                            ->label('投稿者')
                            ->relationship('author', 'name')
                            ->required()
                            ->default(fn () => auth()->id()),

                        Forms\Components\Select::make('categories')
                            ->label('カテゴリ')
                            ->relationship('categories', 'name')
                            ->multiple()
                            ->preload(),

                        Forms\Components\Select::make('tags')
                            ->label('タグ')
                            ->relationship('tags', 'name')
                            ->multiple()
                            ->preload()
                            ->createOptionForm([
                                Forms\Components\TextInput::make('name')->required(),
                                Forms\Components\TextInput::make('slug')->required(),
                            ]),

                        Forms\Components\FileUpload::make('thumbnail_url')
                            ->label('サムネイル画像')
                            ->image()
                            ->directory('thumbnails')
                            ->nullable(),

                        Forms\Components\FileUpload::make('attachments')
                            ->label('添付ファイル')
                            ->multiple()
                            ->directory('post-attachments')
                            ->acceptedFileTypes([
                                'application/pdf',
                                'application/msword',
                                'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                                'application/vnd.ms-excel',
                                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                                'application/vnd.ms-powerpoint',
                                'application/vnd.openxmlformats-officedocument.presentationml.presentation',
                            ])
                            ->maxSize(10240)
                            ->storeFileNamesIn('attachment_names')
                            ->downloadable()
                            ->openable()
                            ->reorderable()
                            ->appendFiles()
                            ->nullable()
                            ->helperText('Word / PDF / Excel / PowerPoint（各10MBまで）。閲覧者は記事ページからダウンロードできます。'),
                    ])
                    ->columnSpan(1),

                Forms\Components\Section::make('抜粋')
                    ->schema([
                        Forms\Components\Textarea::make('excerpt')
                            ->label('抜粋・概要')
                            ->rows(3)
                            ->maxLength(500)
                            ->nullable()
                            ->helperText('一覧ページに表示されるサマリ文（省略可）'),
                    ])
                    ->columnSpan(3),

                Forms\Components\Section::make('本文')
                    ->schema([
                        Forms\Components\Toggle::make('show_toc')
                            ->label('本文の先頭に目次を表示')
                            ->helperText('ONにすると、本文中の見出し（H2/H3）から自動生成した目次が記事の先頭に表示されます。本文の任意の場所から見出しへリンクを貼りたい場合は、リンク入力欄に「#section-1」「#section-2」… と連番で指定してください（上から順に振られます）。')
                            ->default(false)
                            ->inline(false),

                        Forms\Components\RichEditor::make('content')
                            ->label('')
                            ->toolbarButtons([
                                'attachFiles',
                                'blockquote',
                                'bold',
                                'bulletList',
                                'codeBlock',
                                'h2',
                                'h3',
                                'italic',
                                'link',
                                'orderedList',
                                'redo',
                                'strike',
                                'underline',
                                'undo',
                            ])
                            ->fileAttachmentsDisk('public')
                            ->fileAttachmentsDirectory('post-images')
                            ->columnSpanFull(),
                    ])
                    ->columnSpan(3),
            ])
            ->columns(3);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                Tables\Columns\IconColumn::make('pinned_at')
                    ->label('📌')
                    ->boolean()
                    ->trueIcon('heroicon-s-bookmark')
                    ->falseIcon('heroicon-o-bookmark')
                    ->trueColor('warning')
                    ->falseColor('gray')
                    ->sortable(),

                Tables\Columns\TextColumn::make('type')
                    ->label('種別')
                    ->badge()
                    ->sortable()
                    ->color(fn (string $state): string => match ($state) {
                        'news'      => 'info',
                        'blog'      => 'success',
                        'activity'  => 'warning',
                        'admission' => 'danger',
                        default     => 'gray',
                    })
                    ->formatStateUsing(fn (string $state): string => match ($state) {
                        'news'      => 'NEWS',
                        'blog'      => 'Blog',
                        'activity'  => '活動報告',
                        'admission' => '入ゼミ',
                        default     => $state,
                    }),

                Tables\Columns\TextColumn::make('title')
                    ->label('タイトル')
                    ->searchable()
                    ->sortable()
                    ->limit(40),

                Tables\Columns\TextColumn::make('author.name')
                    ->label('投稿者')
                    ->sortable(),

                Tables\Columns\TextColumn::make('cohort.generation')
                    ->label('期')
                    ->formatStateUsing(fn ($state) => $state ? "{$state}期" : '-')
                    ->sortable()
                    ->toggleable(),

                Tables\Columns\TextColumn::make('status')
                    ->label('状態')
                    ->badge()
                    ->color(fn (string $state): string => match ($state) {
                        'published' => 'success',
                        'draft'     => 'gray',
                        default     => 'gray',
                    })
                    ->formatStateUsing(fn (string $state): string => match ($state) {
                        'published' => '公開',
                        'draft'     => '下書き',
                        default     => $state,
                    }),

                Tables\Columns\TextColumn::make('published_at')
                    ->label('公開日')
                    ->date('Y.m.d')
                    ->sortable(),

                Tables\Columns\TextColumn::make('updated_at')
                    ->label('更新日')
                    ->date('Y.m.d')
                    ->sortable()
                    ->toggleable(isToggledHiddenByDefault: true),
            ])
            ->defaultSort('published_at', 'desc')
            ->filters([
                Tables\Filters\SelectFilter::make('type')
                    ->label('種別')
                    ->options([
                        'news'      => 'NEWS',
                        'blog'      => 'Blog',
                        'activity'  => '活動報告',
                        'admission' => '入ゼミ',
                    ]),

                Tables\Filters\SelectFilter::make('status')
                    ->label('ステータス')
                    ->options([
                        'draft'     => '下書き',
                        'published' => '公開',
                    ]),
            ])
            ->actions([
                Tables\Actions\EditAction::make(),
                Tables\Actions\DeleteAction::make(),
            ])
            ->bulkActions([
                Tables\Actions\BulkActionGroup::make([
                    Tables\Actions\DeleteBulkAction::make(),
                ]),
            ]);
    }

    public static function getRelations(): array
    {
        return [];
    }

    public static function getPages(): array
    {
        return [
            'index'  => Pages\ListPosts::route('/'),
            'create' => Pages\CreatePost::route('/create'),
            'edit'   => Pages\EditPost::route('/{record}/edit'),
        ];
    }
}
